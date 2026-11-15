"""Tests for the safe signal state machine (Scenario 5, safety requirements)."""
from datetime import datetime, timedelta, timezone

from app.ai_engine import signal_engine
from app.core.config import settings
from app.core.constants import SignalState


def _past(seconds: float) -> datetime:
    return datetime.now(timezone.utc) - timedelta(seconds=seconds)


def test_normal_to_preparing_on_approach():
    t = signal_engine.advance(
        current="NORMAL", intent="prepare", last_change=_past(1), manual_override=False
    )
    assert t and t.to_state == SignalState.PREPARING


def test_priority_never_jumps_straight_to_green():
    # From NORMAL a priority intent must first go to PREPARING, not ACTIVE.
    t = signal_engine.advance(
        current="NORMAL", intent="priority", last_change=_past(1), manual_override=False
    )
    assert t.to_state == SignalState.PREPARING


def test_priority_requested_holds_until_clearance():
    # Not enough time elapsed -> stay in PRIORITY_REQUESTED (conflicts stopping).
    t = signal_engine.advance(
        current="PRIORITY_REQUESTED", intent="priority",
        last_change=_past(0.5), manual_override=False,
    )
    assert t is None

    # After yellow + all-red clearance -> grant green.
    elapsed = settings.yellow_seconds + settings.all_red_clearance_seconds + 0.1
    t = signal_engine.advance(
        current="PRIORITY_REQUESTED", intent="priority",
        last_change=_past(elapsed), manual_override=False,
    )
    assert t.to_state == SignalState.PRIORITY_ACTIVE


def test_min_green_enforced_before_clearing():
    t = signal_engine.advance(
        current="PRIORITY_ACTIVE", intent="clear",
        last_change=_past(0.1), manual_override=False,
    )
    assert t is None  # must hold minimum green
    t = signal_engine.advance(
        current="PRIORITY_ACTIVE", intent="clear",
        last_change=_past(settings.min_green_seconds + 0.1), manual_override=False,
    )
    assert t.to_state == SignalState.CLEARING


def test_restore_sequence_clearing_restoring_normal():
    t = signal_engine.advance(
        current="CLEARING", intent="clear",
        last_change=_past(settings.yellow_seconds + 0.1), manual_override=False,
    )
    assert t.to_state == SignalState.RESTORING
    t = signal_engine.advance(
        current="RESTORING", intent="clear",
        last_change=_past(settings.all_red_clearance_seconds + 0.1), manual_override=False,
    )
    assert t.to_state == SignalState.NORMAL


def test_safe_mode_always_reachable():
    t = signal_engine.advance(
        current="PRIORITY_ACTIVE", intent="safe", last_change=_past(1), manual_override=False
    )
    assert t.to_state == SignalState.SAFE_MODE


def test_manual_override_freezes_auto_transitions():
    t = signal_engine.advance(
        current="NORMAL", intent="priority", last_change=_past(1), manual_override=True
    )
    assert t is None


def test_invalid_transition_rejected():
    assert not signal_engine.is_valid_transition(SignalState.NORMAL, SignalState.PRIORITY_ACTIVE)
    assert signal_engine.is_valid_transition(SignalState.NORMAL, SignalState.PREPARING)
