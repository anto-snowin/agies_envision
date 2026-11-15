"""Runtime system settings stored in the DB (toggleable from the dashboard)."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import SystemSetting

DEFAULTS = {
    "ai_enabled": "true",
    "simulation_paused": "false",
}


def get(db: Session, key: str) -> str:
    row = db.query(SystemSetting).filter(SystemSetting.key == key).first()
    if row is None:
        return DEFAULTS.get(key, "")
    return row.value


def get_bool(db: Session, key: str) -> bool:
    return get(db, key).strip().lower() in ("1", "true", "yes", "on")


def set(db: Session, key: str, value: str) -> None:
    row = db.query(SystemSetting).filter(SystemSetting.key == key).first()
    if row is None:
        row = SystemSetting(key=key, value=value)
        db.add(row)
    else:
        row.value = value
    db.commit()


def ensure_defaults(db: Session) -> None:
    for k, v in DEFAULTS.items():
        if db.query(SystemSetting).filter(SystemSetting.key == k).first() is None:
            db.add(SystemSetting(key=k, value=v))
    db.commit()
