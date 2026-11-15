"""Traffic signal monitoring & manual override (admin only for control)."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.ai_engine import signal_engine
from app.communication.ws_manager import manager
from app.core.constants import SignalState, TrafficDensity, WSEvent
from app.database.db import get_db
from app.models import SignalStateHistory, TrafficSignal, User
from app.schemas.schemas import SignalOut, SignalOverride
from app.services import audit

router = APIRouter(prefix="/api/signals", tags=["signals"])


@router.get("", response_model=list[SignalOut])
def list_signals(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(TrafficSignal).all()


@router.post("/{code}/override")
async def override_signal(
    code: str,
    body: SignalOverride,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """Authorized manual override. Only ADMIN may send signal commands.

    This is a SIMULATED controller — no real infrastructure is touched. All
    overrides are validated against the safe state machine and audit-logged.
    """
    sig = db.query(TrafficSignal).filter(TrafficSignal.code == code).first()
    if sig is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Signal not found")

    if body.manual_override is not None:
        sig.manual_override = body.manual_override

    if body.density is not None:
        try:
            TrafficDensity(body.density)
        except ValueError:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid density")
        sig.density = body.density

    if body.state is not None:
        try:
            target = SignalState(body.state)
        except ValueError:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid signal state")
        # Validate the transition even under manual control, except explicit
        # SAFE_MODE which is always permitted as a fail-safe.
        if target != SignalState.SAFE_MODE and not signal_engine.is_valid_transition(
            SignalState(sig.state), target
        ):
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Illegal transition {sig.state} -> {body.state}",
            )
        db.add(
            SignalStateHistory(
                signal_id=sig.id,
                from_state=sig.state,
                to_state=target.value,
                reason=f"manual override by {admin.username}",
            )
        )
        sig.state = target.value
        sig.last_state_change = datetime.now(timezone.utc)

    db.commit()
    audit.record(
        db, actor=admin.username, action="signal.override", target=sig.code,
        detail=f"state={body.state} density={body.density} manual={body.manual_override}",
    )
    payload = {
        "id": sig.id,
        "code": sig.code,
        "name": sig.name,
        "lat": sig.lat,
        "lng": sig.lng,
        "state": sig.state,
        "light": signal_engine.light_for(sig.state),
        "density": sig.density,
        "manual_override": sig.manual_override,
    }
    await manager.broadcast(WSEvent.SIGNAL_UPDATED.value, payload)
    return payload
