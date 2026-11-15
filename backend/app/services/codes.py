"""Human-friendly unique code generation for emergencies."""
from __future__ import annotations

import secrets
from datetime import datetime, timezone


def emergency_code() -> str:
    stamp = datetime.now(timezone.utc).strftime("%y%m%d")
    rnd = secrets.token_hex(2).upper()
    return f"EMG-{stamp}-{rnd}"
