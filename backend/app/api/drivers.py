"""Driver account management (admin only)."""
from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.communication.ws_manager import manager
from app.core.constants import AmbulanceStatus, Role, WSEvent
from app.core.security import hash_password
from app.database.db import get_db
from app.models import Ambulance, Driver, User
from app.schemas.schemas import DriverCreate, DriverCreated
from app.services import audit

router = APIRouter(prefix="/api/drivers", tags=["drivers"])


def _next_code(db: Session, column, prefix: str, start: int) -> str:
    """Next free code in a PREFIX-NNN series, e.g. AMB-103 after AMB-102."""
    pattern = re.compile(rf"{re.escape(prefix)}-(\d+)")
    matches = (pattern.fullmatch(code) for (code,) in db.query(column))
    highest = max((int(m.group(1)) for m in matches if m), default=start - 1)
    return f"{prefix}-{highest + 1:03d}"


@router.post("", response_model=DriverCreated, status_code=status.HTTP_201_CREATED)
async def create_driver(
    body: DriverCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Create a driver's login, profile and ambulance together, or none of them."""
    actor = admin.username
    if db.query(User).filter(func.lower(User.username) == body.username).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "That username is already taken")

    try:
        user = User(
            username=body.username,
            full_name=body.full_name,
            hashed_password=hash_password(body.password),
            role=Role.AMBULANCE_DRIVER.value,
            is_active=True,
        )
        db.add(user)
        db.flush()  # assigns user.id without committing
        driver = Driver(
            user_id=user.id,
            driver_code=_next_code(db, Driver.driver_code, "DRV", 1),
            phone=body.phone,
        )
        db.add(driver)
        db.flush()
        # OFFLINE until the driver signs in and goes online, like seeded units.
        ambulance = Ambulance(
            code=_next_code(db, Ambulance.code, "AMB", 101),
            driver_id=driver.id,
            status=AmbulanceStatus.OFFLINE.value,
            home_lat=body.home_lat, home_lng=body.home_lng,
            last_lat=body.home_lat, last_lng=body.home_lng,
        )
        db.add(ambulance)
        db.flush()
        created = DriverCreated(
            username=user.username,
            full_name=user.full_name,
            driver_code=driver.driver_code,
            ambulance_code=ambulance.code,
        )
        # audit.record commits, so the three records and their audit entry land
        # in one transaction.
        audit.record(
            db, actor=actor, action="driver.created", target=created.driver_code,
            detail=f"username={created.username} ambulance={created.ambulance_code}",
        )
    except IntegrityError:
        # Another admin took the same username or code between check and insert.
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Another driver was added at the same moment. Please try again.",
        )

    await manager.broadcast(
        WSEvent.AMBULANCE_STATUS_UPDATED.value,
        {
            "ambulance_code": created.ambulance_code,
            "driver_code": created.driver_code,
            "status": AmbulanceStatus.OFFLINE.value,
        },
    )
    return created
