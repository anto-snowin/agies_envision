"""Tests for ETA, traffic, route scoring and geo helpers."""
from app.ai_engine import eta_engine, route_engine
from app.ai_engine.traffic_engine import delay_factor
from app.services.geo import distance_m, path_length_m, point_at_distance, project_distance_along


def test_distance_known_value():
    # ~1.11 km between 1 degree of latitude is ~111km; 0.01 deg ~ 1.11km
    d = distance_m((12.97, 77.59), (12.98, 77.59))
    assert 1050 < d < 1150


def test_point_at_distance_midpoint():
    path = [(0.0, 0.0), (0.0, 1.0)]  # along a line of longitude-ish
    total = path_length_m(path)
    mid = point_at_distance(path, total / 2)
    assert abs(mid[1] - 0.5) < 1e-6


def test_project_distance_along_increases():
    path = [(12.97, 77.59), (12.97, 77.60), (12.97, 77.61)]
    a = project_distance_along(path, (12.97, 77.595))
    b = project_distance_along(path, (12.97, 77.605))
    assert b > a


def test_eta_decreases_with_distance():
    near = eta_engine.estimate(remaining_distance_m=500, current_speed_kmh=40)
    far = eta_engine.estimate(remaining_distance_m=5000, current_speed_kmh=40)
    assert far.seconds > near.seconds
    assert ":" in far.mm_ss


def test_eta_traffic_increases_time():
    low = eta_engine.estimate(remaining_distance_m=2000, current_speed_kmh=40, density="LOW")
    severe = eta_engine.estimate(remaining_distance_m=2000, current_speed_kmh=40, density="SEVERE")
    assert severe.seconds > low.seconds


def test_traffic_delay_factor_monotonic():
    assert delay_factor("LOW") < delay_factor("MEDIUM") < delay_factor("HIGH") < delay_factor("SEVERE")


def test_route_switch_threshold_prevents_flapping():
    # A tiny improvement should NOT trigger a switch.
    from app.ai_engine.route_engine import RouteResult

    rr = RouteResult(geometry=[(0, 0)], distance_m=1000, duration_s=600, provider="osrm")
    assert route_engine.choose_best(rr, current_best_duration=610) is False
    # A large improvement should.
    assert route_engine.choose_best(rr, current_best_duration=1000) is True
    # No current route -> always choose.
    assert route_engine.choose_best(rr, current_best_duration=None) is True
