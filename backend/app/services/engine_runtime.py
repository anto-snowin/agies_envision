"""Background engine runtime.

A single asyncio loop drives all active corridors once per tick:
  * optional GPS SIMULATION: moves ambulances along their route and records
    pings (clearly labelled source="sim") so the full demo runs without phones;
  * runs the corridor engine for each active assignment;
  * broadcasts signal, corridor, ambulance-location and system-status events.

The loop is resilient: one assignment failing never stops the others, and the
loop keeps running across WebSocket disconnects and client reconnects.
"""
from __future__ import annotations

import asyncio
import json
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

from app.ai_engine import corridor_engine
from app.ai_engine.eta_engine import estimate
from app.communication.ws_manager import manager
from app.core.config import settings
from app.core.constants import (
    AmbulanceStatus,
    AssignmentStatus,
    WSEvent,
)
from app.database.db import SessionLocal
from app.models import Ambulance, EmergencyAssignment, GpsPing, Route
from app.services import settings_store
from app.services.geo import path_length_m, point_at_distance

logger = logging.getLogger("aegis.runtime")


@dataclass
class _Sim:
    along_m: float
    speed_mps: float
    active: bool = True
    phase: str = "to_patient"  # to_patient | to_hospital


# assignment_id -> sim state
_sims: dict[int, _Sim] = {}
_task: Optional[asyncio.Task] = None
_running = False


def start_simulation(assignment_id: int, speed_kmh: float = 45.0) -> None:
    _sims[assignment_id] = _Sim(along_m=0.0, speed_mps=speed_kmh * 1000 / 3600)
    logger.info("Simulation driver started for assignment %s", assignment_id)


def stop_simulation(assignment_id: int) -> None:
    _sims.pop(assignment_id, None)


def is_simulating(assignment_id: int) -> bool:
    return assignment_id in _sims and _sims[assignment_id].active


def _route_geometry(route: Route) -> list[tuple[float, float]]:
    try:
        return [(float(p[0]), float(p[1])) for p in json.loads(route.geometry_json)]
    except Exception:
        return []


async def _advance_sim(db, assignment: EmergencyAssignment, now: datetime) -> Optional[dict]:
    """Move a simulated ambulance one tick along its route. Returns a location
    event payload if it moved."""
    sim = _sims.get(assignment.id)
    if sim is None or not sim.active:
        return None
    route = assignment.route
    if route is None:
        return None
    geom = _route_geometry(route)
    if len(geom) < 2:
        return None

    total = path_length_m(geom)
    sim.along_m = min(total, sim.along_m + sim.speed_mps * settings.corridor_tick_seconds)
    lat, lng = point_at_distance(geom, sim.along_m)

    amb: Ambulance = db.get(Ambulance, assignment.ambulance_id)
    amb.last_lat = lat
    amb.last_lng = lng
    amb.last_speed_kmh = sim.speed_mps * 3600 / 1000
    amb.last_gps_at = now
    amb.status = AmbulanceStatus.EN_ROUTE.value
    db.add(
        GpsPing(
            ambulance_id=amb.id,
            assignment_id=assignment.id,
            lat=lat,
            lng=lng,
            speed_kmh=amb.last_speed_kmh,
            source="sim",
            recorded_at=now,
        )
    )
    db.commit()

    reached_end = sim.along_m >= total - 1.0
    return {
        "ambulance_id": amb.id,
        "ambulance_code": amb.code,
        "lat": lat,
        "lng": lng,
        "speed_kmh": amb.last_speed_kmh,
        "source": "sim",
        "reached_end": reached_end,
        "assignment_id": assignment.id,
    }


async def _process_assignment(db, assignment: EmergencyAssignment, ai_enabled: bool, now: datetime):
    events: list[tuple[str, dict]] = []

    # 1) advance simulated ambulance if applicable
    loc = await _advance_sim(db, assignment, now)
    if loc is not None:
        events.append((WSEvent.AMBULANCE_LOCATION_UPDATED.value, loc))

    # 2) run corridor engine
    result = corridor_engine.tick(db, assignment, now=now, ai_enabled=ai_enabled)
    for sig in result.changed_signals:
        events.append((WSEvent.SIGNAL_UPDATED.value, sig))

    # 3) ETA to current objective
    route = assignment.route
    amb: Ambulance = db.get(Ambulance, assignment.ambulance_id)
    if route and amb and amb.last_lat is not None:
        remaining = max(0.0, route.distance_m - result.ambulance_along_m)
        upcoming = sum(1 for ri in route.intersections if not ri.passed)
        eta = estimate(
            remaining_distance_m=remaining,
            current_speed_kmh=amb.last_speed_kmh,
            upcoming_intersections=upcoming,
        )
        events.append(
            (
                WSEvent.CORRIDOR_UPDATED.value,
                {
                    "assignment_id": assignment.id,
                    "emergency_public_code": assignment.emergency.public_code if assignment.emergency else "",
                    "active_target_sequence": result.active_target_sequence,
                    "gps_stale": result.gps_stale,
                    "ambulance_along_m": round(result.ambulance_along_m, 1),
                    "remaining_distance_m": round(remaining, 1),
                    "eta_seconds": round(eta.seconds, 1),
                    "eta_text": eta.mm_ss,
                },
            )
        )
    return events


async def _run_once():
    db = SessionLocal()
    try:
        if settings_store.get_bool(db, "simulation_paused"):
            return
        ai_enabled = settings_store.get_bool(db, "ai_enabled")
        active_statuses = (
            AssignmentStatus.ACCEPTED.value,
            AssignmentStatus.EN_ROUTE_TO_PATIENT.value,
            AssignmentStatus.AT_PATIENT.value,
            AssignmentStatus.EN_ROUTE_TO_HOSPITAL.value,
        )
        assignments = (
            db.query(EmergencyAssignment)
            .filter(EmergencyAssignment.status.in_(active_statuses))
            .all()
        )
        now = datetime.now(timezone.utc)
        all_events: list[tuple[str, dict]] = []
        for a in assignments:
            try:
                all_events.extend(await _process_assignment(db, a, ai_enabled, now))
            except Exception:
                logger.exception("Assignment %s tick failed; continuing.", a.id)
                db.rollback()
        for event, payload in all_events:
            await manager.broadcast(event, payload)
    finally:
        db.close()


async def _loop():
    global _running
    _running = True
    logger.info("Engine runtime loop started (tick=%.1fs)", settings.corridor_tick_seconds)
    while _running:
        try:
            await _run_once()
        except Exception:
            logger.exception("Engine loop iteration failed; continuing.")
        await asyncio.sleep(settings.corridor_tick_seconds)


def start() -> None:
    global _task
    if _task is None or _task.done():
        _task = asyncio.create_task(_loop())


async def stop() -> None:
    global _running, _task
    _running = False
    if _task:
        _task.cancel()
        try:
            await _task
        except (asyncio.CancelledError, Exception):
            pass
        _task = None
