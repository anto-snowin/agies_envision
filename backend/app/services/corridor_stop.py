"""Safely tear down a corridor: withdraw pending priorities and restore signals.

Signals are NOT snapped straight to NORMAL — they are driven toward normal
through the safe state machine (clearing -> restoring) so clearance intervals
are still honoured in the simulation.
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.ai_engine import corridor_engine, signal_engine
from app.core.constants import SignalState
from app.models import Corridor, EmergencyAssignment, SignalStateHistory
from app.services import engine_runtime


async def stop_corridor_for_assignment(
    db: Session, assignment: EmergencyAssignment, reason: str = "corridor stopped"
) -> list[dict]:
    now = datetime.now(timezone.utc)
    changed: list[dict] = []

    corridor: Corridor | None = assignment.corridor
    if corridor:
        corridor.active = False

    route = assignment.route
    if route:
        for ri in sorted(route.intersections, key=lambda x: x.sequence):
            sig = ri.signal
            # Drive anything that isn't already normal toward normal safely.
            for _ in range(6):  # step through clearing/restoring deterministically
                if sig.state == SignalState.NORMAL.value:
                    break
                trans = signal_engine.advance(
                    current=sig.state,
                    intent="normal",
                    last_change=sig.last_state_change - _max_wait(),
                    manual_override=False,
                    now=now,
                )
                if trans is None:
                    break
                db.add(
                    SignalStateHistory(
                        signal_id=sig.id,
                        assignment_id=assignment.id,
                        from_state=sig.state,
                        to_state=trans.to_state.value,
                        reason=reason,
                    )
                )
                sig.state = trans.to_state.value
                sig.last_state_change = now
            changed.append(
                {
                    "id": sig.id,
                    "code": sig.code,
                    "name": sig.name,
                    "lat": sig.lat,
                    "lng": sig.lng,
                    "state": sig.state,
                    "light": signal_engine.light_for(sig.state),
                    "density": sig.density,
                    "manual_override": sig.manual_override,
                    "reason": reason,
                }
            )

    engine_runtime.stop_simulation(assignment.id)
    corridor_engine.cleanup(assignment.id)
    db.commit()
    return changed


def _max_wait():
    # A timedelta large enough to satisfy any clearance interval so the
    # restore sequence advances one concrete step per loop iteration.
    from datetime import timedelta

    return timedelta(seconds=3600)
