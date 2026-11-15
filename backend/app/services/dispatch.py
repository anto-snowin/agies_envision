"""Dispatch service: ambulance assignment, route building, intersection matching.

All critical decisions (which ambulance, which route, which signals belong to a
corridor) are made here in the backend, never by the frontend.
"""
from __future__ import annotations

import json
import logging
from typing import Optional

from sqlalchemy.orm import Session

from app.ai_engine import route_engine
from app.ai_engine.route_engine import RouteResult
from app.core.constants import (
    AmbulanceStatus,
    AssignmentStatus,
    EmergencyStatus,
)
from app.models import (
    Ambulance,
    Corridor,
    Emergency,
    EmergencyAssignment,
    Hospital,
    Route,
    RouteIntersection,
    TrafficSignal,
)
from app.services import audit
from app.services.geo import distance_m, project_distance_along

logger = logging.getLogger("aegis.dispatch")

# How close a signal must be to the route to be considered "on" it (metres).
SIGNAL_MATCH_RADIUS_M = 120.0


def find_available_ambulance(db: Session, emergency: Emergency) -> Optional[Ambulance]:
    """Pick the nearest AVAILABLE ambulance to the emergency location."""
    candidates = (
        db.query(Ambulance)
        .filter(Ambulance.status == AmbulanceStatus.AVAILABLE.value)
        .all()
    )
    if not candidates:
        return None

    def _dist(a: Ambulance) -> float:
        if a.last_lat is not None and a.last_lng is not None:
            return distance_m((a.last_lat, a.last_lng), (emergency.lat, emergency.lng))
        return distance_m((a.home_lat, a.home_lng), (emergency.lat, emergency.lng))

    return min(candidates, key=_dist)


def nearest_hospital(db: Session, lat: float, lng: float) -> Optional[Hospital]:
    hospitals = db.query(Hospital).all()
    if not hospitals:
        return None
    return min(hospitals, key=lambda h: distance_m((h.lat, h.lng), (lat, lng)))


def match_intersections(db: Session, route: Route, geometry: list[tuple[float, float]]) -> int:
    """Attach traffic signals that lie on/near the route, ordered by progress."""
    signals = db.query(TrafficSignal).all()
    matched: list[tuple[float, TrafficSignal]] = []
    for sig in signals:
        along = project_distance_along(geometry, (sig.lat, sig.lng))
        point_on_route = _nearest_point_distance(geometry, (sig.lat, sig.lng))
        if point_on_route <= SIGNAL_MATCH_RADIUS_M:
            matched.append((along, sig))
    matched.sort(key=lambda t: t[0])
    for seq, (along, sig) in enumerate(matched):
        db.add(
            RouteIntersection(
                route_id=route.id,
                signal_id=sig.id,
                sequence=seq,
                distance_along_route_m=along,
            )
        )
    return len(matched)


def _nearest_point_distance(geometry: list[tuple[float, float]], point) -> float:
    best = float("inf")
    for v in geometry:
        d = distance_m(v, point)
        if d < best:
            best = d
    return best


async def build_route_for_assignment(
    db: Session, assignment: EmergencyAssignment, start: tuple[float, float],
    end: tuple[float, float],
) -> Route:
    """Compute and persist the route + matched intersections for an assignment."""
    rr: RouteResult = await route_engine.compute_route(start, end)

    # Replace any existing route for this assignment.
    existing = db.query(Route).filter(Route.assignment_id == assignment.id).first()
    if existing:
        db.delete(existing)
        db.flush()

    route = Route(
        assignment_id=assignment.id,
        geometry_json=json.dumps([[lat, lng] for lat, lng in rr.geometry]),
        alt_geometry_json=json.dumps(
            [[lat, lng] for lat, lng in (rr.alternatives[0] if rr.alternatives else [])]
        ),
        distance_m=rr.distance_m,
        duration_s=rr.duration_s,
        provider=rr.provider,
        score=route_engine.score_route(rr.distance_m, rr.duration_s, 0, 0.0),
    )
    db.add(route)
    db.flush()
    n = match_intersections(db, route, rr.geometry)
    db.commit()
    db.refresh(route)
    logger.info(
        "Route built for assignment %s: %.0fm, %.0fs, provider=%s, %d intersections",
        assignment.id, rr.distance_m, rr.duration_s, rr.provider, n,
    )
    return route


def assign_ambulance(db: Session, emergency: Emergency, ambulance: Ambulance) -> EmergencyAssignment:
    """Create a PENDING assignment and move states accordingly."""
    hospital = nearest_hospital(db, emergency.lat, emergency.lng)
    # Reuse an existing (e.g. previously rejected) assignment row for this
    # emergency to respect the one-assignment-per-emergency constraint.
    assignment = (
        db.query(EmergencyAssignment)
        .filter(EmergencyAssignment.emergency_id == emergency.id)
        .first()
    )
    if assignment is None:
        assignment = EmergencyAssignment(emergency_id=emergency.id)
        db.add(assignment)
    assignment.ambulance_id = ambulance.id
    assignment.hospital_id = hospital.id if hospital else None
    assignment.status = AssignmentStatus.PENDING.value
    assignment.accepted_at = None
    assignment.completed_at = None
    ambulance.status = AmbulanceStatus.ASSIGNED.value
    emergency.status = EmergencyStatus.ASSIGNED.value
    db.commit()
    db.refresh(assignment)
    audit.record(
        db, actor="dispatch", action="ambulance.assigned",
        target=f"emergency:{emergency.public_code}",
        detail=f"ambulance={ambulance.code}",
    )
    return assignment


def dispatch_pending(db: Session) -> list[dict]:
    """Assign any WAITING emergencies (without an active assignment) to the
    nearest available ambulance. Returns broadcast payloads for each new offer.

    Called both when an emergency is created and when a driver comes online, so
    dispatch is robust regardless of event ordering.
    """
    from app.core.constants import EmergencyStatus as _ES

    waiting = (
        db.query(Emergency)
        .filter(Emergency.status.in_([_ES.WAITING.value, _ES.RECEIVED.value]))
        .order_by(Emergency.created_at.asc())
        .all()
    )
    events: list[dict] = []
    for e in waiting:
        # Skip if it already has a live (non-rejected/cancelled) assignment.
        active = (
            db.query(EmergencyAssignment)
            .filter(
                EmergencyAssignment.emergency_id == e.id,
                EmergencyAssignment.status.notin_(
                    [AssignmentStatus.REJECTED.value, AssignmentStatus.CANCELLED.value]
                ),
            )
            .first()
        )
        if active:
            continue
        amb = find_available_ambulance(db, e)
        if amb is None:
            break  # no ambulances free; stop trying
        assignment = assign_ambulance(db, e, amb)
        events.append(
            {
                "public_code": e.public_code,
                "emergency_public_code": e.public_code,
                "assignment_id": assignment.id,
                "ambulance_code": amb.code,
                "driver_code": amb.driver.driver_code if amb.driver else None,
                "status": assignment.status,
            }
        )
    return events


def start_corridor(db: Session, assignment: EmergencyAssignment) -> Corridor:
    existing = db.query(Corridor).filter(Corridor.assignment_id == assignment.id).first()
    if existing:
        existing.active = True
        db.commit()
        return existing
    corridor = Corridor(assignment_id=assignment.id, active=True)
    db.add(corridor)
    db.commit()
    db.refresh(corridor)
    return corridor
