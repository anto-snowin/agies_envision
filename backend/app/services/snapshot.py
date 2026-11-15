"""Builds a full system snapshot for the dashboard (REST + initial WS payload)."""
from __future__ import annotations

import json
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.ai_engine import signal_engine
from app.core.constants import AmbulanceStatus, AssignmentStatus, EmergencyStatus
from app.models import (
    Ambulance,
    Corridor,
    Emergency,
    EmergencyAssignment,
    Route,
    TrafficSignal,
)
from app.services import settings_store


def _gps_fresh(amb: Ambulance) -> bool:
    if amb.last_gps_at is None:
        return False
    ts = amb.last_gps_at
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return (datetime.now(timezone.utc) - ts).total_seconds() <= 8.0


def build(db: Session) -> dict:
    emergencies = db.query(Emergency).order_by(Emergency.created_at.desc()).all()
    ambulances = db.query(Ambulance).all()
    signals = db.query(TrafficSignal).all()
    assignments = db.query(EmergencyAssignment).all()

    active_emergency_statuses = {
        EmergencyStatus.RECEIVED.value,
        EmergencyStatus.WAITING.value,
        EmergencyStatus.ASSIGNED.value,
        EmergencyStatus.EN_ROUTE_TO_PATIENT.value,
        EmergencyStatus.AT_PATIENT.value,
        EmergencyStatus.EN_ROUTE_TO_HOSPITAL.value,
        EmergencyStatus.APPROACHING.value,
    }
    active_assignment_statuses = {
        AssignmentStatus.ACCEPTED.value,
        AssignmentStatus.EN_ROUTE_TO_PATIENT.value,
        AssignmentStatus.AT_PATIENT.value,
        AssignmentStatus.EN_ROUTE_TO_HOSPITAL.value,
    }

    routes_by_assignment: dict[int, Route] = {
        r.assignment_id: r for r in db.query(Route).all()
    }
    corridors_by_assignment: dict[int, Corridor] = {
        c.assignment_id: c for c in db.query(Corridor).all()
    }

    emergency_rows = []
    for e in emergencies:
        a = e.assignment
        emergency_rows.append(
            {
                "id": e.id,
                "public_code": e.public_code,
                "category": e.category,
                "status": e.status,
                "lat": e.lat,
                "lng": e.lng,
                "location_source": e.location_source,
                "created_at": e.created_at,
                "assignment_id": a.id if a else None,
                "ambulance_id": a.ambulance_id if a else None,
            }
        )

    route_rows = []
    for a in assignments:
        if a.status not in active_assignment_statuses:
            continue
        r = routes_by_assignment.get(a.id)
        c = corridors_by_assignment.get(a.id)
        if r is None:
            continue
        try:
            geom = json.loads(r.geometry_json)
            alt = json.loads(r.alt_geometry_json)
        except Exception:
            geom, alt = [], []
        route_rows.append(
            {
                "assignment_id": a.id,
                "emergency_public_code": a.emergency.public_code if a.emergency else "",
                "ambulance_id": a.ambulance_id,
                "geometry": geom,
                "alt_geometry": alt,
                "distance_m": r.distance_m,
                "duration_s": r.duration_s,
                "provider": r.provider,
                "active_target_sequence": c.active_target_sequence if c else None,
                "intersections": [
                    {
                        "signal_id": ri.signal_id,
                        "sequence": ri.sequence,
                        "distance_along_route_m": ri.distance_along_route_m,
                        "passed": ri.passed,
                    }
                    for ri in sorted(r.intersections, key=lambda x: x.sequence)
                ],
            }
        )

    stats = {
        "total_emergencies": len(emergencies),
        "active_emergencies": sum(1 for e in emergencies if e.status in active_emergency_statuses),
        "available_ambulances": sum(1 for a in ambulances if a.status == AmbulanceStatus.AVAILABLE.value),
        "assigned_ambulances": sum(1 for a in ambulances if a.status in (AmbulanceStatus.ASSIGNED.value, AmbulanceStatus.EN_ROUTE.value, AmbulanceStatus.BUSY.value)),
        "active_corridors": sum(1 for c in corridors_by_assignment.values() if c.active),
        "active_priorities": sum(1 for s in signals if s.state in ("PRIORITY_REQUESTED", "PRIORITY_ACTIVE")),
        "ai_enabled": settings_store.get_bool(db, "ai_enabled"),
        "simulation_paused": settings_store.get_bool(db, "simulation_paused"),
        "system_health": "OK",
    }

    return {
        "generated_at": datetime.now(timezone.utc),
        "stats": stats,
        "emergencies": emergency_rows,
        "ambulances": [
            {
                "id": a.id,
                "code": a.code,
                "status": a.status,
                "lat": a.last_lat,
                "lng": a.last_lng,
                "speed_kmh": a.last_speed_kmh,
                "gps_fresh": _gps_fresh(a),
                "last_gps_at": a.last_gps_at,
            }
            for a in ambulances
        ],
        "signals": [
            {
                "id": s.id,
                "code": s.code,
                "name": s.name,
                "lat": s.lat,
                "lng": s.lng,
                "state": s.state,
                "light": signal_engine.light_for(s.state),
                "density": s.density,
                "manual_override": s.manual_override,
                "last_state_change": s.last_state_change,
            }
            for s in signals
        ],
        "routes": route_rows,
    }
