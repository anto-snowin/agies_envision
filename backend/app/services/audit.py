"""Audit logging service — records every critical operation."""
from __future__ import annotations

import logging

from sqlalchemy.orm import Session

from app.models import AuditLog

logger = logging.getLogger("aegis.audit")


def record(db: Session, *, actor: str, action: str, target: str = "", detail: str = "") -> None:
    entry = AuditLog(actor=actor, action=action, target=target, detail=detail)
    db.add(entry)
    db.commit()
    logger.info("AUDIT actor=%s action=%s target=%s", actor, action, target)
