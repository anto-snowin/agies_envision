"""Corridor engine scenario tests (4, 6, 7) via deterministic direct ticks.

Builds an isolated assignment/route/signals in the DB and drives the ambulance
by setting its last-known position, then calls corridor_engine.tick directly so
timing is fully controlled (no reliance on the background loop).
"""
import json
from datetime import datetime, timedelta, timezone

import pytest

from app.ai_engine import corridor_engine
from app.core.config import settings
from app.core.constants import AmbulanceStatus, AssignmentStatus, SignalState
from app.models import (
    Ambulance, Corridor, Emergency, EmergencyAssignment, Route,
    RouteIntersection, TrafficSignal,
)
from app.services.geo import point_at_distance


def _utcnow():
    return datetime.now(timezone.utc)


_SEQ = {"n": 0}


@pytest.fixture
def scenario(client, db):
    """A straight 3000 m corridor with 3 signals at 1000/2000/3000 m.

    All codes are uniquified per invocation so the shared session DB does not
    hit unique-constraint collisions between tests.
    """
    _SEQ["n"] += 1
    tag = _SEQ["n"]
    # Straight line heading east.
    start = (12.9000, 77.6000)
    end = (12.9000, 77.6300)
    # Build geometry as many points for good projection.
    geom = [(start[0], start[1] + (end[1] - start[1]) * t / 30) for t in range(31)]

    emg = Emergency(public_code=f"EMG-COR-{tag}", category="MEDICAL", lat=end[0], lng=end[1],
                    status="EN_ROUTE_TO_PATIENT")
    db.add(emg)
    db.commit()
    amb = Ambulance(code=f"AMB-COR-{tag}", status=AmbulanceStatus.EN_ROUTE.value,
                    last_lat=start[0], last_lng=start[1], last_gps_at=_utcnow())
    db.add(amb)
    db.commit()
    asg = EmergencyAssignment(emergency_id=emg.id, ambulance_id=amb.id,
                              status=AssignmentStatus.ACCEPTED.value)
    db.add(asg)
    db.commit()
    route = Route(assignment_id=asg.id, geometry_json=json.dumps([[a, b] for a, b in geom]),
                  distance_m=3000, duration_s=300, provider="simulated")
    db.add(route)
    db.commit()
    corr = Corridor(assignment_id=asg.id, active=True)
    db.add(corr)
    db.commit()

    sigs = []
    for i, dist in enumerate([1000, 2000, 3000], 1):
        lat, lng = point_at_distance(geom, dist)
        s = TrafficSignal(code=f"SIG-C{tag}-{i}", name=f"J{i}", lat=lat, lng=lng, density="MEDIUM")
        db.add(s)
        db.commit()
        db.add(RouteIntersection(route_id=route.id, signal_id=s.id, sequence=i - 1,
                                 distance_along_route_m=dist))
        sigs.append(s)
    db.commit()
    db.refresh(asg)
    corridor_engine.cleanup(asg.id)
    return {"asg": asg, "amb": amb, "geom": geom, "sigs": sigs, "route": route}


def _lin(a, b):
    return [t / 30 for t in range(31)]


def _move(db, amb, geom, dist_m):
    lat, lng = point_at_distance(geom, dist_m)
    amb.last_lat, amb.last_lng = lat, lng
    amb.last_gps_at = _utcnow()
    db.commit()


def _state(db, sig_id):
    return db.get(TrafficSignal, sig_id).state


def test_scenario_4_preparation(scenario, db):
    s = scenario
    # Ambulance 500 m from SIG-C1 (within 600 m prepare, outside 250 m priority).
    _move(db, s["amb"], s["geom"], 1000 - 500)
    corridor_engine.tick(db, s["asg"])
    assert _state(db, s["sigs"][0].id) == SignalState.PREPARING.value


def test_scenario_5_and_6_priority_then_passage(scenario, db):
    s = scenario
    amb = s["amb"]
    sig1 = s["sigs"][0]

    # Approach SIG-C1 into the priority zone.
    _move(db, amb, s["geom"], 1000 - 150)
    corridor_engine.tick(db, s["asg"])  # NORMAL->PREPARING
    corridor_engine.tick(db, s["asg"])  # PREPARING->PRIORITY_REQUESTED
    assert _state(db, sig1.id) == SignalState.PRIORITY_REQUESTED.value

    # Simulate clearance time having elapsed, then tick -> PRIORITY_ACTIVE.
    sig1 = db.get(TrafficSignal, sig1.id)
    sig1.last_state_change = _utcnow() - timedelta(
        seconds=settings.yellow_seconds + settings.all_red_clearance_seconds + 1
    )
    db.commit()
    corridor_engine.tick(db, s["asg"])
    assert _state(db, sig1.id) == SignalState.PRIORITY_ACTIVE.value

    # Ambulance passes SIG-C1; backdate min-green so clearing is allowed.
    sig1 = db.get(TrafficSignal, sig1.id)
    sig1.last_state_change = _utcnow() - timedelta(seconds=settings.min_green_seconds + 1)
    db.commit()
    _move(db, amb, s["geom"], 1000 + settings.cleared_distance_m + 40)
    # Need hysteresis_count confirmations before it is marked passed.
    for _ in range(settings.hysteresis_count + 1):
        corridor_engine.tick(db, s["asg"])

    ri1 = db.query(RouteIntersection).filter_by(route_id=s["route"].id, sequence=0).first()
    assert ri1.passed is True
    # SIG-C1 now leaving priority (CLEARING/RESTORING/NORMAL), and SIG-C2 becomes target.
    assert _state(db, sig1.id) in (
        SignalState.CLEARING.value, SignalState.RESTORING.value, SignalState.NORMAL.value
    )


def test_scenario_7_stale_gps_safe_handling(scenario, db):
    s = scenario
    amb = s["amb"]
    sig1 = s["sigs"][0]

    # Put SIG-C1 into PRIORITY_ACTIVE first (fresh GPS).
    _move(db, amb, s["geom"], 1000 - 150)
    corridor_engine.tick(db, s["asg"])
    corridor_engine.tick(db, s["asg"])
    sig1 = db.get(TrafficSignal, sig1.id)
    sig1.last_state_change = _utcnow() - timedelta(
        seconds=settings.yellow_seconds + settings.all_red_clearance_seconds + 1
    )
    db.commit()
    corridor_engine.tick(db, s["asg"])
    assert _state(db, sig1.id) == SignalState.PRIORITY_ACTIVE.value

    # Now GPS goes stale.
    amb = db.get(Ambulance, amb.id)
    amb.last_gps_at = _utcnow() - timedelta(seconds=settings.gps_stale_seconds + 5)
    db.commit()
    result = corridor_engine.tick(db, s["asg"])
    assert result.gps_stale is True
    # Active priority must fall back to SAFE_MODE; no new priority granted.
    assert _state(db, sig1.id) == SignalState.SAFE_MODE.value


def test_ai_disabled_suppresses_priority(scenario, db):
    s = scenario
    _move(db, s["amb"], s["geom"], 1000 - 150)
    # With AI disabled, a signal in the priority zone must NOT get priority.
    corridor_engine.tick(db, s["asg"], ai_enabled=False)
    corridor_engine.tick(db, s["asg"], ai_enabled=False)
    assert _state(db, s["sigs"][0].id) == SignalState.NORMAL.value
