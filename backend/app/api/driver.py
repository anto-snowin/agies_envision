"""Ambulance driver endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import require_driver
from app.communication.ws_manager import manager
from app.core.constants import (
    AmbulanceStatus,
    AssignmentStatus,
    EmergencyStatus,
    WSEvent,
)
from app.database.db import get_db
from app.models import Ambulance, Driver, EmergencyAssignment, Hospital, User
from app.schemas.schemas import AssignmentDecision
from app.services import audit, dispatch, engine_runtime
from app.services.corridor_stop import stop_corridor_for_assignment

router = APIRouter(prefix="/api/driver", tags=["driver"])


def _driver_of(db: Session, user: User) -> Driver:
    driver = db.query(Driver).filter(Driver.user_id == user.id).first()
    if driver is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Driver profile not found")
    return driver


def _ambulance_of(db: Session, driver: Driver) -> Ambulance:
    amb = db.query(Ambulance).filter(Ambulance.driver_id == driver.id).first()
    if amb is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No ambulance assigned to driver")
    return amb


@router.post("/availability")
async def set_availability(
    online: bool = Body(embed=True),
    db: Session = Depends(get_db),
    user: User = Depends(require_driver),
):
    driver = _driver_of(db, user)
    amb = _ambulance_of(db, driver)
    driver.is_online = online
    # Only free ambulances flip between OFFLINE/AVAILABLE here.
    if amb.status in (AmbulanceStatus.OFFLINE.value, AmbulanceStatus.AVAILABLE.value):
        amb.status = AmbulanceStatus.AVAILABLE.value if online else AmbulanceStatus.OFFLINE.value
    db.commit()
    await manager.broadcast(
        WSEvent.AMBULANCE_STATUS_UPDATED.value,
        {"ambulance_code": amb.code, "driver_code": driver.driver_code, "status": amb.status},
    )
    # Coming online may let us dispatch an emergency that was waiting.
    if online:
        for ev in dispatch.dispatch_pending(db):
            await manager.broadcast(WSEvent.AMBULANCE_ASSIGNED.value, ev)
    return {"online": driver.is_online, "ambulance_status": amb.status}


@router.get("/assignment")
def current_assignment(db: Session = Depends(get_db), user: User = Depends(require_driver)):
    driver = _driver_of(db, user)
    amb = _ambulance_of(db, driver)
    active = (
        db.query(EmergencyAssignment)
        .filter(
            EmergencyAssignment.ambulance_id == amb.id,
            EmergencyAssignment.status.notin_(
                [
                    AssignmentStatus.COMPLETED.value,
                    AssignmentStatus.CANCELLED.value,
                    AssignmentStatus.REJECTED.value,
                ]
            ),
        )
        .order_by(EmergencyAssignment.created_at.desc())
        .first()
    )
    if active is None:
        return {"assignment": None, "ambulance": {"code": amb.code, "status": amb.status}}
    e = active.emergency
    hospital = db.get(Hospital, active.hospital_id) if active.hospital_id else None
    return {
        "assignment": {
            "id": active.id,
            "status": active.status,
            "emergency": {
                "public_code": e.public_code,
                "category": e.category,
                "description": e.description,
                "lat": e.lat,
                "lng": e.lng,
            },
            "hospital": {"name": hospital.name, "lat": hospital.lat, "lng": hospital.lng}
            if hospital else None,
            "is_simulating": engine_runtime.is_simulating(active.id),
        },
        "ambulance": {"code": amb.code, "status": amb.status},
    }


@router.post("/assignments/{assignment_id}/decision")
async def decide(
    assignment_id: int,
    body: AssignmentDecision,
    db: Session = Depends(get_db),
    user: User = Depends(require_driver),
):
    driver = _driver_of(db, user)
    amb = _ambulance_of(db, driver)
    a = db.get(EmergencyAssignment, assignment_id)
    if a is None or a.ambulance_id != amb.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Assignment not found")
    if a.status != AssignmentStatus.PENDING.value:
        raise HTTPException(status.HTTP_409_CONFLICT, "Assignment is not pending")

    e = a.emergency
    if not body.accept:
        a.status = AssignmentStatus.REJECTED.value
        amb.status = AmbulanceStatus.AVAILABLE.value
        e.status = EmergencyStatus.WAITING.value
        db.commit()
        audit.record(db, actor=user.username, action="assignment.rejected", target=e.public_code)
        await manager.broadcast(
            WSEvent.EMERGENCY_UPDATED.value,
            {"public_code": e.public_code, "emergency_public_code": e.public_code, "status": e.status},
        )
        return {"status": a.status}

    # Accept: build route (ambulance -> patient), start corridor.
    from datetime import datetime, timezone

    a.status = AssignmentStatus.ACCEPTED.value
    a.accepted_at = datetime.now(timezone.utc)
    amb.status = AmbulanceStatus.EN_ROUTE.value
    e.status = EmergencyStatus.EN_ROUTE_TO_PATIENT.value
    db.commit()

    start = (amb.last_lat or amb.home_lat, amb.last_lng or amb.home_lng)
    end = (e.lat, e.lng)
    route = await dispatch.build_route_for_assignment(db, a, start, end)
    dispatch.start_corridor(db, a)

    audit.record(db, actor=user.username, action="assignment.accepted", target=e.public_code)
    await manager.broadcast(
        WSEvent.EMERGENCY_UPDATED.value,
        {"public_code": e.public_code, "emergency_public_code": e.public_code, "status": e.status},
    )
    await manager.broadcast(
        WSEvent.ROUTE_UPDATED.value,
        {"assignment_id": a.id, "distance_m": route.distance_m, "provider": route.provider},
    )
    return {"status": a.status, "route_provider": route.provider, "distance_m": route.distance_m}


_STATUS_FLOW = {
    "start_journey": (AssignmentStatus.EN_ROUTE_TO_PATIENT, EmergencyStatus.EN_ROUTE_TO_PATIENT),
    "confirm_pickup": (AssignmentStatus.AT_PATIENT, EmergencyStatus.AT_PATIENT),
    "start_hospital": (AssignmentStatus.EN_ROUTE_TO_HOSPITAL, EmergencyStatus.EN_ROUTE_TO_HOSPITAL),
    "confirm_arrival": (AssignmentStatus.EN_ROUTE_TO_HOSPITAL, EmergencyStatus.EN_ROUTE_TO_HOSPITAL),
}


@router.post("/assignments/{assignment_id}/action")
async def driver_action(
    assignment_id: int,
    action: str = Body(embed=True),
    db: Session = Depends(get_db),
    user: User = Depends(require_driver),
):
    driver = _driver_of(db, user)
    amb = _ambulance_of(db, driver)
    a = db.get(EmergencyAssignment, assignment_id)
    if a is None or a.ambulance_id != amb.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Assignment not found")
    e = a.emergency

    if action in ("complete", "cancel"):
        changed = await stop_corridor_for_assignment(
            db, a, reason=f"driver {action}"
        )
        from datetime import datetime, timezone

        a.status = (
            AssignmentStatus.COMPLETED.value if action == "complete"
            else AssignmentStatus.CANCELLED.value
        )
        a.completed_at = datetime.now(timezone.utc)
        e.status = (
            EmergencyStatus.COMPLETED.value if action == "complete"
            else EmergencyStatus.CANCELLED.value
        )
        amb.status = AmbulanceStatus.AVAILABLE.value
        db.commit()
        audit.record(db, actor=user.username, action=f"assignment.{action}", target=e.public_code)
        await manager.broadcast(
            WSEvent.EMERGENCY_UPDATED.value,
            {"public_code": e.public_code, "emergency_public_code": e.public_code, "status": e.status},
        )
        for sig in changed:
            await manager.broadcast(WSEvent.SIGNAL_UPDATED.value, sig)

        # When reaching the patient is done and we start the hospital leg, a
        # separate "start_hospital" action rebuilds the route (handled below).
        return {"status": a.status}

    if action == "start_hospital_route":
        # Rebuild the route from current position to the hospital and restart corridor.
        hospital = db.get(Hospital, a.hospital_id) if a.hospital_id else None
        if hospital is None:
            raise HTTPException(status.HTTP_409_CONFLICT, "No hospital on assignment")
        start = (amb.last_lat or e.lat, amb.last_lng or e.lng)
        route = await dispatch.build_route_for_assignment(db, a, start, (hospital.lat, hospital.lng))
        dispatch.start_corridor(db, a)
        a.status = AssignmentStatus.EN_ROUTE_TO_HOSPITAL.value
        e.status = EmergencyStatus.EN_ROUTE_TO_HOSPITAL.value
        db.commit()
        # Reset simulation progress for the new leg if simulating.
        if engine_runtime.is_simulating(a.id):
            engine_runtime.start_simulation(a.id)
        await manager.broadcast(
            WSEvent.ROUTE_UPDATED.value,
            {"assignment_id": a.id, "distance_m": route.distance_m, "provider": route.provider},
        )
        return {"status": a.status, "route_provider": route.provider}

    if action not in _STATUS_FLOW:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Unknown action '{action}'")
    astatus, estatus = _STATUS_FLOW[action]
    a.status = astatus.value
    e.status = estatus.value
    db.commit()
    audit.record(db, actor=user.username, action=f"assignment.{action}", target=e.public_code)
    await manager.broadcast(
        WSEvent.EMERGENCY_UPDATED.value,
        {"public_code": e.public_code, "emergency_public_code": e.public_code, "status": e.status},
    )
    return {"status": a.status}


@router.post("/assignments/{assignment_id}/simulate")
def start_sim(
    assignment_id: int,
    speed_kmh: float = Body(default=45.0, embed=True),
    db: Session = Depends(get_db),
    user: User = Depends(require_driver),
):
    """Start GPS SIMULATION driving (moves the ambulance along its route).

    Clearly labelled as simulated — pings recorded with source='sim'. Lets the
    full demo run without physically moving the phone.
    """
    driver = _driver_of(db, user)
    amb = _ambulance_of(db, driver)
    a = db.get(EmergencyAssignment, assignment_id)
    if a is None or a.ambulance_id != amb.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Assignment not found")
    if a.route is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Accept the assignment first (no route yet)")
    engine_runtime.start_simulation(assignment_id, speed_kmh)
    audit.record(db, actor=user.username, action="assignment.simulate.start", target=str(assignment_id))
    return {"simulating": True, "speed_kmh": speed_kmh}


@router.post("/assignments/{assignment_id}/simulate/stop")
def stop_sim(
    assignment_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_driver),
):
    engine_runtime.stop_simulation(assignment_id)
    return {"simulating": False}
