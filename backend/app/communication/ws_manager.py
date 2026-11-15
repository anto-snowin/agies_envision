"""WebSocket connection manager with role-aware broadcasting.

Clients connect to /ws and authenticate with a JWT (query param). Events are
only delivered to clients whose role is authorized to receive them. REST
endpoints remain fully functional even if no WebSocket is connected.
"""
from __future__ import annotations

import asyncio
import json
import logging
from dataclasses import dataclass, field
from typing import Any, Set

from fastapi import WebSocket

from app.core.constants import Role, WSEvent

logger = logging.getLogger("aegis.ws")

# Which roles may receive each event. ADMIN sees everything.
# Public users must never receive private operational data.
_EVENT_AUDIENCE: dict[str, Set[str]] = {
    WSEvent.EMERGENCY_CREATED.value: {Role.ADMIN.value},
    WSEvent.EMERGENCY_UPDATED.value: {Role.ADMIN.value, Role.AMBULANCE_DRIVER.value, Role.PUBLIC_USER.value},
    WSEvent.AMBULANCE_ASSIGNED.value: {Role.ADMIN.value, Role.AMBULANCE_DRIVER.value, Role.PUBLIC_USER.value},
    WSEvent.AMBULANCE_LOCATION_UPDATED.value: {Role.ADMIN.value, Role.AMBULANCE_DRIVER.value},
    WSEvent.AMBULANCE_STATUS_UPDATED.value: {Role.ADMIN.value, Role.AMBULANCE_DRIVER.value},
    WSEvent.ROUTE_UPDATED.value: {Role.ADMIN.value, Role.AMBULANCE_DRIVER.value},
    WSEvent.CORRIDOR_UPDATED.value: {Role.ADMIN.value},
    WSEvent.SIGNAL_UPDATED.value: {Role.ADMIN.value},
    WSEvent.SYSTEM_STATUS_UPDATED.value: {Role.ADMIN.value},
    WSEvent.SNAPSHOT.value: {Role.ADMIN.value},
}


@dataclass
class Connection:
    ws: WebSocket
    role: str
    username: str
    # For PUBLIC_USER / driver filtering: the public_code or driver_code they own.
    scope: str = ""


@dataclass
class ConnectionManager:
    active: list[Connection] = field(default_factory=list)
    _lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    async def connect(self, ws: WebSocket, role: str, username: str, scope: str = "") -> Connection:
        await ws.accept()
        conn = Connection(ws=ws, role=role, username=username, scope=scope)
        async with self._lock:
            self.active.append(conn)
        logger.info("WS connect role=%s user=%s (total=%d)", role, username, len(self.active))
        return conn

    async def disconnect(self, conn: Connection) -> None:
        async with self._lock:
            if conn in self.active:
                self.active.remove(conn)
        logger.info("WS disconnect user=%s (total=%d)", conn.username, len(self.active))

    def _authorized(self, conn: Connection, event: str, payload: dict[str, Any]) -> bool:
        audience = _EVENT_AUDIENCE.get(event, {Role.ADMIN.value})
        if conn.role not in audience:
            return False
        # Public users and drivers only get events scoped to them.
        if conn.role == Role.PUBLIC_USER.value:
            code = payload.get("public_code") or payload.get("emergency_public_code")
            return code is not None and code == conn.scope
        if conn.role == Role.AMBULANCE_DRIVER.value:
            dcode = payload.get("driver_code")
            # Driver-scoped events must match; unscoped operational events are allowed.
            if dcode is not None:
                return dcode == conn.scope
            return True
        return True  # ADMIN

    async def broadcast(self, event: str, payload: dict[str, Any]) -> None:
        message = json.dumps({"event": event, "data": payload}, default=str)
        dead: list[Connection] = []
        # Snapshot to avoid mutation during iteration.
        for conn in list(self.active):
            if not self._authorized(conn, event, payload):
                continue
            try:
                await conn.ws.send_text(message)
            except Exception:
                dead.append(conn)
        for conn in dead:
            await self.disconnect(conn)

    async def send_personal(self, conn: Connection, event: str, payload: dict[str, Any]) -> None:
        try:
            await conn.ws.send_text(
                json.dumps({"event": event, "data": payload}, default=str)
            )
        except Exception:
            await self.disconnect(conn)


manager = ConnectionManager()
