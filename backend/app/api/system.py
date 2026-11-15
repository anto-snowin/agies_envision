"""System monitoring & control (dashboard)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.communication.ws_manager import manager
from app.core.constants import WSEvent
from app.database.db import get_db
from app.models import AuditLog, User
from app.services import audit, settings_store, snapshot

router = APIRouter(prefix="/api/system", tags=["system"])


@router.get("/snapshot")
def get_snapshot(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return snapshot.build(db)


@router.get("/settings")
def get_settings(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return {
        "ai_enabled": settings_store.get_bool(db, "ai_enabled"),
        "simulation_paused": settings_store.get_bool(db, "simulation_paused"),
    }


@router.post("/ai")
async def toggle_ai(
    enabled: bool, db: Session = Depends(get_db), admin: User = Depends(require_admin)
):
    """AI ON/OFF. AI OFF stops automatic PRIORITY generation but keeps safety
    constraints, signal restoration and audit logging fully active."""
    settings_store.set(db, "ai_enabled", "true" if enabled else "false")
    audit.record(db, actor=admin.username, action="system.ai", detail=f"enabled={enabled}")
    await manager.broadcast(
        WSEvent.SYSTEM_STATUS_UPDATED.value, {"ai_enabled": enabled}
    )
    return {"ai_enabled": enabled}


@router.post("/simulation/pause")
async def pause_simulation(
    paused: bool, db: Session = Depends(get_db), admin: User = Depends(require_admin)
):
    settings_store.set(db, "simulation_paused", "true" if paused else "false")
    audit.record(db, actor=admin.username, action="system.simulation", detail=f"paused={paused}")
    await manager.broadcast(
        WSEvent.SYSTEM_STATUS_UPDATED.value, {"simulation_paused": paused}
    )
    return {"simulation_paused": paused}


@router.get("/audit")
def get_audit(
    limit: int = 100, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(min(limit, 500)).all()
    return [
        {
            "actor": r.actor,
            "action": r.action,
            "target": r.target,
            "detail": r.detail,
            "created_at": r.created_at,
        }
        for r in rows
    ]
