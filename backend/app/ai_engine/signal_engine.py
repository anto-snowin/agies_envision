"""Traffic signal safe state machine (SIMULATED controller).

This is NOT a certified traffic controller and never connects to real road
infrastructure. It enforces safety constraints for the simulation:

  * minimum green, yellow and all-red clearance intervals,
  * validated transitions only (no illegal jumps),
  * no instantaneous jump straight to PRIORITY_ACTIVE (must pass through
    PRIORITY_REQUESTED + clearance so conflicting movements are stopped first),
  * a SAFE_MODE fallback for stale GPS / communication failure.

The corridor engine expresses *intent* (normal / prepare / priority / clear /
safe) and this machine computes the next safe concrete state given the time
spent in the current state.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

from app.core.config import settings
from app.core.constants import SIGNAL_LIGHT, SignalState

# Allowed transitions. SAFE_MODE is reachable from anywhere (fail-safe).
_ALLOWED: dict[SignalState, set[SignalState]] = {
    SignalState.NORMAL: {SignalState.PREPARING, SignalState.SAFE_MODE},
    SignalState.PREPARING: {
        SignalState.PRIORITY_REQUESTED,
        SignalState.NORMAL,
        SignalState.SAFE_MODE,
    },
    SignalState.PRIORITY_REQUESTED: {
        SignalState.PRIORITY_ACTIVE,
        SignalState.CLEARING,
        SignalState.SAFE_MODE,
    },
    SignalState.PRIORITY_ACTIVE: {SignalState.CLEARING, SignalState.SAFE_MODE},
    SignalState.CLEARING: {SignalState.RESTORING, SignalState.SAFE_MODE},
    SignalState.RESTORING: {SignalState.NORMAL, SignalState.SAFE_MODE},
    SignalState.SAFE_MODE: {SignalState.RESTORING, SignalState.NORMAL},
}


@dataclass
class Transition:
    to_state: SignalState
    reason: str


def is_valid_transition(frm: SignalState, to: SignalState) -> bool:
    if frm == to:
        return True
    return to in _ALLOWED.get(frm, set())


def light_for(state: str) -> str:
    try:
        return SIGNAL_LIGHT[SignalState(state)]
    except (ValueError, KeyError):
        return "RED"


def _secs_in_state(last_change: datetime, now: datetime) -> float:
    if last_change.tzinfo is None:
        last_change = last_change.replace(tzinfo=timezone.utc)
    return (now - last_change).total_seconds()


def advance(
    *,
    current: str,
    intent: str,
    last_change: datetime,
    manual_override: bool,
    now: Optional[datetime] = None,
) -> Optional[Transition]:
    """Return the next safe transition, or None to stay in the current state.

    intent: "normal" | "prepare" | "priority" | "clear" | "safe".
    Manual override freezes automatic transitions (operator is in control).
    """
    now = now or datetime.now(timezone.utc)
    cur = SignalState(current)
    elapsed = _secs_in_state(last_change, now)

    # Fail-safe always wins and is always permitted.
    if intent == "safe":
        if cur != SignalState.SAFE_MODE:
            return Transition(SignalState.SAFE_MODE, "fail-safe: stale GPS / comms loss")
        return None

    if manual_override:
        return None  # operator controls transitions manually

    # Recover out of SAFE_MODE only via the restoring sequence.
    if cur == SignalState.SAFE_MODE:
        if intent in ("normal", "clear"):
            return Transition(SignalState.RESTORING, "recovering from safe mode")
        return None

    # --- NORMAL requested (restore / not approaching) ---
    if intent == "normal":
        if cur == SignalState.NORMAL:
            return None
        if cur in (SignalState.PRIORITY_ACTIVE, SignalState.PRIORITY_REQUESTED):
            # Must clear before restoring (enforces green->yellow->all-red).
            if cur == SignalState.PRIORITY_ACTIVE and elapsed < settings.min_green_seconds:
                return None  # hold minimum green first
            return Transition(SignalState.CLEARING, "ambulance passed / aborted")
        if cur == SignalState.CLEARING:
            if elapsed >= settings.yellow_seconds:
                return Transition(SignalState.RESTORING, "yellow elapsed")
            return None
        if cur == SignalState.RESTORING:
            if elapsed >= settings.all_red_clearance_seconds:
                return Transition(SignalState.NORMAL, "all-red clearance elapsed")
            return None
        if cur == SignalState.PREPARING:
            return Transition(SignalState.NORMAL, "no longer approaching")

    # --- PREPARE requested (ambulance within prepare distance) ---
    if intent == "prepare":
        if cur == SignalState.NORMAL:
            return Transition(SignalState.PREPARING, "ambulance approaching")
        return None

    # --- PRIORITY requested (ambulance close, grant green safely) ---
    if intent == "priority":
        if cur == SignalState.NORMAL:
            return Transition(SignalState.PREPARING, "approaching (pre-priority)")
        if cur == SignalState.PREPARING:
            return Transition(
                SignalState.PRIORITY_REQUESTED, "priority requested; stopping conflicts"
            )
        if cur == SignalState.PRIORITY_REQUESTED:
            # Hold yellow + all-red so conflicting movements stop before green.
            if elapsed >= (settings.yellow_seconds + settings.all_red_clearance_seconds):
                return Transition(SignalState.PRIORITY_ACTIVE, "clearance done; green granted")
            return None
        return None  # already active

    # --- CLEAR requested (ambulance has passed) ---
    if intent == "clear":
        if cur == SignalState.PRIORITY_ACTIVE:
            if elapsed < settings.min_green_seconds:
                return None
            return Transition(SignalState.CLEARING, "ambulance cleared intersection")
        if cur == SignalState.CLEARING and elapsed >= settings.yellow_seconds:
            return Transition(SignalState.RESTORING, "yellow elapsed")
        if cur == SignalState.RESTORING and elapsed >= settings.all_red_clearance_seconds:
            return Transition(SignalState.NORMAL, "restored to normal")
        if cur in (SignalState.NORMAL, SignalState.PREPARING):
            return Transition(SignalState.NORMAL, "cleared")
    return None
