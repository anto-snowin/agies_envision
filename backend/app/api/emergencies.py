"""Emergency reporting & monitoring endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.communication.ws_manager import manager
from app.core.constants import (
    AmbulanceStatus,
    AssignmentStatus,
    EmergencyStatus,
    WSEvent,
)
from app.database.db import get_db
from app.models import Ambulance, Emergency, EmergencyAssignment, User
from app.schemas.schemas import EmergencyCreate, EmergencyOut
from app.services import audit, codes, dispatch
from app.services.corridor_stop import stop_corridor_for_assignment

router = APIRouter(prefix="/api/emergencies", tags=["emergencies"])


@router.post("", response_model=EmergencyOut, status_code=status.HTTP_201_CREATED)
async def create_emergency(body: EmergencyCreate, db: Session = Depends(get_db)):
    """Public endpoint — guest reporting is allowed (no auth required).

    On creation the backend tries to auto-assign the nearest available
    ambulance (a PENDING offer the driver must accept). No ambulance dispatch
    is *confirmed* here — only offered.
    """
    emergency = Emergency(
        public_code=codes.emergency_code(),
        reporter_name=body.reporter_name,
        reporter_phone=body.reporter_phone,
        category=body.category.value,
        description=body.description,
        lat=body.lat,
        lng=body.lng,
        gps_accuracy_m=body.gps_accuracy_m,
        location_source=body.location_source,
        status=EmergencyStatus.RECEIVED.value,
    )
    db.add(emergency)
    db.commit()
    db.refresh(emergency)

    audit.record(
        db, actor="public", action="emergency.created",
        target=emergency.public_code, detail=f"category={emergency.category}",
    )
    await manager.broadcast(
        WSEvent.EMERGENCY_CREATED.value,
        {
            "id": emergency.id,
            "public_code": emergency.public_code,
            "category": emergency.category,
            "lat": emergency.lat,
            "lng": emergency.lng,
            "status": emergency.status,
            "location_source": emergency.location_source,
        },
    )

    # Mark as waiting, then try auto-dispatch to the nearest available ambulance.
    emergency.status = EmergencyStatus.WAITING.value
    db.commit()
    for ev in dispatch.dispatch_pending(db):
        await manager.broadcast(WSEvent.AMBULANCE_ASSIGNED.value, ev)

    db.refresh(emergency)
    return emergency


@router.get("/{public_code}/status")
def emergency_status(public_code: str, db: Session = Depends(get_db)):
    """Public status polling. Returns only non-sensitive status fields."""
    e = db.query(Emergency).filter(Emergency.public_code == public_code).first()
    if e is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Emergency not found")
    a = e.assignment
    ambulance_code = None
    if a:
        amb = db.get(Ambulance, a.ambulance_id)
        ambulance_code = amb.code if amb else None
    return {
        "public_code": e.public_code,
        "status": e.status,
        "category": e.category,
        "ambulance_assigned": a is not None and a.status != AssignmentStatus.REJECTED.value,
        "ambulance_code": ambulance_code,
        "created_at": e.created_at,
    }


@router.get("", response_model=list[EmergencyOut])
def list_emergencies(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return db.query(Emergency).order_by(Emergency.created_at.desc()).all()


@router.post("/{public_code}/cancel")
async def cancel_emergency(
    public_code: str, db: Session = Depends(get_db), admin: User = Depends(require_admin)
):
    """Cancel an emergency: stops the corridor, withdraws priorities, restores
    signals safely and frees the ambulance."""
    e = db.query(Emergency).filter(Emergency.public_code == public_code).first()
    if e is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Emergency not found")
    if e.status in (EmergencyStatus.COMPLETED.value, EmergencyStatus.CANCELLED.value):
        raise HTTPException(status.HTTP_409_CONFLICT, "Emergency already closed")

    e.status = EmergencyStatus.CANCELLED.value
    a = e.assignment
    changed_signals = []
    if a:
        changed_signals = await stop_corridor_for_assignment(db, a, reason="emergency cancelled")
        a.status = AssignmentStatus.CANCELLED.value
        amb = db.get(Ambulance, a.ambulance_id)
        if amb:
            amb.status = AmbulanceStatus.AVAILABLE.value
    db.commit()

    audit.record(db, actor=admin.username, action="emergency.cancelled", target=public_code)
    await manager.broadcast(
        WSEvent.EMERGENCY_UPDATED.value,
        {"public_code": e.public_code, "emergency_public_code": e.public_code, "status": e.status},
    )
    for sig in changed_signals:
        await manager.broadcast(WSEvent.SIGNAL_UPDATED.value, sig)
    return {"public_code": public_code, "status": e.status, "signals_restored": len(changed_signals)}
