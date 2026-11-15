"""GPS ingestion from the driver app (real device GPS)."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import require_driver
from app.communication.ws_manager import manager
from app.core.constants import AmbulanceStatus, WSEvent
from app.database.db import get_db
from app.models import Ambulance, Driver, EmergencyAssignment, GpsPing, User
from app.schemas.schemas import GpsUpdate

router = APIRouter(prefix="/api/gps", tags=["gps"])


@router.post("")
async def post_gps(
    body: GpsUpdate, db: Session = Depends(get_db), user: User = Depends(require_driver)
):
    driver = db.query(Driver).filter(Driver.user_id == user.id).first()
    if driver is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Driver profile not found")
    amb = db.query(Ambulance).filter(Ambulance.driver_id == driver.id).first()
    if amb is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No ambulance for driver")

    now = datetime.now(timezone.utc)
    amb.last_lat = body.lat
    amb.last_lng = body.lng
    amb.last_speed_kmh = body.speed_kmh
    amb.last_gps_at = now
    if amb.status == AmbulanceStatus.ASSIGNED.value:
        amb.status = AmbulanceStatus.EN_ROUTE.value

    active = (
        db.query(EmergencyAssignment)
        .filter(
            EmergencyAssignment.ambulance_id == amb.id,
            EmergencyAssignment.status.in_(
                ["ACCEPTED", "EN_ROUTE_TO_PATIENT", "AT_PATIENT", "EN_ROUTE_TO_HOSPITAL"]
            ),
        )
        .first()
    )
    db.add(
        GpsPing(
            ambulance_id=amb.id,
            assignment_id=active.id if active else None,
            lat=body.lat,
            lng=body.lng,
            speed_kmh=body.speed_kmh,
            accuracy_m=body.accuracy_m,
            source=body.source if body.source in ("gps", "sim") else "gps",
            recorded_at=now,
        )
    )
    db.commit()

    await manager.broadcast(
        WSEvent.AMBULANCE_LOCATION_UPDATED.value,
        {
            "ambulance_id": amb.id,
            "ambulance_code": amb.code,
            "driver_code": driver.driver_code,
            "lat": body.lat,
            "lng": body.lng,
            "speed_kmh": body.speed_kmh,
            "source": body.source,
            "assignment_id": active.id if active else None,
        },
    )
    return {"ok": True, "recorded_at": now}
