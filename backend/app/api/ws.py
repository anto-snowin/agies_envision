"""WebSocket endpoint for real-time updates.

Auth: clients pass ?token=<JWT>. Public reporters (no account) may connect with
?scope=<public_code> to receive only updates about their own emergency.
"""
from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.communication.ws_manager import manager
from app.core.constants import Role, WSEvent
from app.core.security import decode_access_token
from app.database.db import SessionLocal
from app.models import Driver, User
from app.services import snapshot

logger = logging.getLogger("aegis.ws")
router = APIRouter()


def _resolve(token: str | None, scope: str | None) -> tuple[str, str, str]:
    """Return (role, username, scope). Falls back to a scoped public viewer."""
    if token:
        payload = decode_access_token(token)
        if payload:
            role = payload.get("role", Role.PUBLIC_USER.value)
            username = payload.get("sub", "unknown")
            db: Session = SessionLocal()
            try:
                drv_scope = ""
                if role == Role.AMBULANCE_DRIVER.value:
                    user = db.query(User).filter(User.username == username).first()
                    if user:
                        d = db.query(Driver).filter(Driver.user_id == user.id).first()
                        drv_scope = d.driver_code if d else ""
                return role, username, drv_scope
            finally:
                db.close()
    # Anonymous public viewer scoped to their emergency code.
    return Role.PUBLIC_USER.value, "guest", scope or ""


@router.websocket("/ws")
async def websocket_endpoint(
    ws: WebSocket,
    token: str | None = Query(default=None),
    scope: str | None = Query(default=None),
):
    role, username, resolved_scope = _resolve(token, scope)
    conn = await manager.connect(ws, role=role, username=username, scope=resolved_scope)

    # Send an initial snapshot to admins so the dashboard renders immediately.
    if role == Role.ADMIN.value:
        db = SessionLocal()
        try:
            await manager.send_personal(conn, WSEvent.SNAPSHOT.value, snapshot.build(db))
        finally:
            db.close()

    try:
        while True:
            # We don't require inbound messages, but reading keeps the socket
            # alive and lets clients send ping/heartbeat frames.
            try:
                msg = await asyncio.wait_for(ws.receive_text(), timeout=30.0)
                if msg == "ping":
                    await ws.send_text('{"event":"pong","data":{}}')
            except asyncio.TimeoutError:
                # Proactive server heartbeat to keep intermediaries from closing.
                await ws.send_text('{"event":"heartbeat","data":{}}')
    except WebSocketDisconnect:
        await manager.disconnect(conn)
    except Exception:
        logger.exception("WS error for user=%s", username)
        await manager.disconnect(conn)
