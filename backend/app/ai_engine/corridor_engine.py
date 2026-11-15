"""Dynamic emergency corridor engine — the core innovation of AEGIS FLOW.

Each tick it:
  1. projects the ambulance's current GPS onto its route,
  2. decides, per upcoming intersection, an intent (normal/prepare/priority/clear),
  3. applies the safe signal state machine to realise that intent,
  4. advances the corridor as intersections are cleared.

Safety & robustness:
  * Only ONE intersection is granted PRIORITY at a time; the next is PREPARING.
  * Hysteresis (N consecutive confirmations) is required before an intersection
    is marked "passed" — a single noisy GPS reading never clears a signal.
  * Stale GPS suppresses NEW priority and drives active priorities to SAFE_MODE.
"""
from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.ai_engine import signal_engine
from app.core.config import settings
from app.core.constants import SignalState
from app.models import (
    Ambulance,
    Corridor,
    EmergencyAssignment,
    Route,
    RouteIntersection,
    SignalStateHistory,
    TrafficSignal,
)
from app.services.geo import project_distance_along

logger = logging.getLogger("aegis.corridor")


# In-memory hysteresis / filtering state keyed by (assignment_id, signal_id).
@dataclass
class _Hyst:
    passed_confirms: int = 0


_state: dict[tuple[int, int], _Hyst] = {}


@dataclass
class TickResult:
    changed_signals: list[dict] = field(default_factory=list)
    active_target_sequence: Optional[int] = None
    gps_stale: bool = False
    ambulance_along_m: float = 0.0


def _parse_geometry(route: Route) -> list[tuple[float, float]]:
    try:
        raw = json.loads(route.geometry_json)
        return [(float(p[0]), float(p[1])) for p in raw]
    except Exception:
        return []


def _gps_age_seconds(amb: Ambulance, now: datetime) -> Optional[float]:
    if amb.last_gps_at is None:
        return None
    ts = amb.last_gps_at
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return (now - ts).total_seconds()


def _apply(
    db: Session,
    signal: TrafficSignal,
    intent: str,
    assignment_id: int,
    now: datetime,
    changed: list[dict],
) -> None:
    trans = signal_engine.advance(
        current=signal.state,
        intent=intent,
        last_change=signal.last_state_change,
        manual_override=signal.manual_override,
        now=now,
    )
    if trans is None:
        return
    from_state = signal.state
    signal.state = trans.to_state.value
    signal.last_state_change = now
    db.add(
        SignalStateHistory(
            signal_id=signal.id,
            assignment_id=assignment_id,
            from_state=from_state,
            to_state=trans.to_state.value,
            reason=trans.reason,
        )
    )
    changed.append(
        {
            "id": signal.id,
            "code": signal.code,
            "name": signal.name,
            "lat": signal.lat,
            "lng": signal.lng,
            "state": signal.state,
            "light": signal_engine.light_for(signal.state),
            "density": signal.density,
            "manual_override": signal.manual_override,
            "reason": trans.reason,
        }
    )


def tick(
    db: Session,
    assignment: EmergencyAssignment,
    now: Optional[datetime] = None,
    ai_enabled: bool = True,
) -> TickResult:
    now = now or datetime.now(timezone.utc)
    result = TickResult()

    route: Optional[Route] = assignment.route
    corridor: Optional[Corridor] = assignment.corridor
    if route is None or corridor is None or not corridor.active:
        return result

    amb: Optional[Ambulance] = db.get(Ambulance, assignment.ambulance_id)
    if amb is None:
        return result

    geometry = _parse_geometry(route)
    intersections: list[RouteIntersection] = sorted(
        route.intersections, key=lambda ri: ri.sequence
    )
    if not geometry or not intersections:
        return result

    gps_age = _gps_age_seconds(amb, now)
    stale = gps_age is None or gps_age > settings.gps_stale_seconds
    result.gps_stale = stale

    # Where is the ambulance along the route right now?
    if amb.last_lat is not None and amb.last_lng is not None:
        along = project_distance_along(geometry, (amb.last_lat, amb.last_lng))
    else:
        along = 0.0
    result.ambulance_along_m = along

    changed: list[dict] = []

    if stale:
        # Fail-safe: no NEW priority. Active priorities drop to SAFE_MODE;
        # everything else is restored to normal.
        for ri in intersections:
            sig = ri.signal
            if sig.state in (
                SignalState.PRIORITY_ACTIVE.value,
                SignalState.PRIORITY_REQUESTED.value,
            ):
                _apply(db, sig, "safe", assignment.id, now, changed)
            elif sig.state not in (SignalState.NORMAL.value, SignalState.SAFE_MODE.value):
                _apply(db, sig, "normal", assignment.id, now, changed)
        if changed:
            db.commit()
        result.changed_signals = changed
        return result

    # Find the first not-yet-passed intersection = current corridor target.
    active_seq: Optional[int] = None
    first_upcoming_found = False

    for ri in intersections:
        key = (assignment.id, ri.signal_id)
        hyst = _state.setdefault(key, _Hyst())
        remaining = ri.distance_along_route_m - along  # +ve = ahead, -ve = behind

        if ri.passed:
            intent = "normal"
        elif remaining <= -settings.cleared_distance_m:
            # Ambulance appears to be past this intersection — require hysteresis.
            hyst.passed_confirms += 1
            if hyst.passed_confirms >= settings.hysteresis_count:
                ri.passed = True
                intent = "clear"
            else:
                intent = "priority"  # don't drop priority until confirmed passed
        else:
            hyst.passed_confirms = 0  # reset if it comes back (GPS noise)
            if not first_upcoming_found:
                first_upcoming_found = True
                active_seq = ri.sequence
                if remaining <= settings.priority_distance_m:
                    intent = "priority"
                elif remaining <= settings.prepare_distance_m:
                    intent = "prepare"
                else:
                    intent = "normal"
            else:
                # Second-nearest upcoming intersection may PREPARE only.
                intent = "prepare" if remaining <= settings.prepare_distance_m else "normal"

        # AI OFF disables automatic PRIORITY generation but keeps safe
        # restoration, state-machine safety and audit logging intact.
        if not ai_enabled and intent in ("priority", "prepare"):
            intent = "normal"

        _apply(db, ri.signal, intent, assignment.id, now, changed)

    corridor.active_target_sequence = active_seq
    result.active_target_sequence = active_seq
    result.changed_signals = changed
    db.commit()
    return result


def cleanup(assignment_id: int) -> None:
    """Drop in-memory hysteresis state for a finished/cancelled assignment."""
    for key in [k for k in _state if k[0] == assignment_id]:
        _state.pop(key, None)
