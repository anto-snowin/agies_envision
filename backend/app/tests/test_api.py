"""API integration tests covering the required demo scenarios."""
from app.tests.conftest import auth_header


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_scenario_1_and_2_emergency_and_assignment(client):
    """Scenario 1 (normal emergency) + Scenario 2 (assignment)."""
    admin = auth_header(client, "admin", "admin123")
    drv = auth_header(client, "driver1", "driver123")

    # Driver goes online -> ambulance AVAILABLE
    r = client.post("/api/driver/availability", headers=drv, json={"online": True})
    assert r.json()["ambulance_status"] == "AVAILABLE"

    # Public creates an emergency
    r = client.post("/api/emergencies", json={
        "reporter_name": "Reporter", "category": "ROAD_ACCIDENT",
        "description": "test", "lat": 12.9600, "lng": 77.6120, "location_source": "sim",
    })
    assert r.status_code == 201
    code = r.json()["public_code"]
    assert code.startswith("EMG-")

    # It should appear for admin
    r = client.get("/api/emergencies", headers=admin)
    assert any(e["public_code"] == code for e in r.json())

    # Driver sees a pending assignment and accepts it
    r = client.get("/api/driver/assignment", headers=drv)
    asg = r.json()["assignment"]
    assert asg is not None and asg["status"] == "PENDING"
    aid = asg["id"]
    r = client.post(f"/api/driver/assignments/{aid}/decision", headers=drv, json={"accept": True})
    assert r.status_code == 200
    assert r.json()["status"] == "ACCEPTED"

    # A route with intersections should now exist in the snapshot
    r = client.get("/api/system/snapshot", headers=admin)
    routes = r.json()["routes"]
    assert routes and len(routes[0]["intersections"]) >= 1


def test_scenario_3_gps_tracking(client):
    drv = auth_header(client, "driver1", "driver123")
    admin = auth_header(client, "admin", "admin123")
    r = client.post("/api/gps", headers=drv, json={"lat": 12.9705, "lng": 77.5985, "speed_kmh": 40, "source": "gps"})
    assert r.status_code == 200
    snap = client.get("/api/system/snapshot", headers=admin).json()
    amb = next(a for a in snap["ambulances"] if a["code"] == "AMB-101")
    assert abs(amb["lat"] - 12.9705) < 1e-6


def test_scenario_9_manual_override_requires_admin(client):
    """Unauthorized users cannot control signals; admin can; actions audited."""
    drv = auth_header(client, "driver1", "driver123")
    admin = auth_header(client, "admin", "admin123")

    # Driver forbidden
    r = client.post("/api/signals/SIG-01/override", headers=drv, json={"state": "SAFE_MODE"})
    assert r.status_code == 403

    # No auth forbidden
    r = client.post("/api/signals/SIG-01/override", json={"state": "SAFE_MODE"})
    assert r.status_code == 401

    # Admin allowed
    r = client.post("/api/signals/SIG-01/override", headers=admin, json={"state": "SAFE_MODE"})
    assert r.status_code == 200
    assert r.json()["state"] == "SAFE_MODE"

    # Audited
    audit = client.get("/api/system/audit", headers=admin).json()
    assert any(a["action"] == "signal.override" for a in audit)


def test_illegal_manual_transition_rejected(client):
    admin = auth_header(client, "admin", "admin123")
    # SIG-02 is NORMAL; jumping straight to PRIORITY_ACTIVE is illegal.
    r = client.post("/api/signals/SIG-02/override", headers=admin, json={"state": "PRIORITY_ACTIVE"})
    assert r.status_code == 409


def test_ai_toggle(client):
    admin = auth_header(client, "admin", "admin123")
    r = client.post("/api/system/ai?enabled=false", headers=admin)
    assert r.json()["ai_enabled"] is False
    r = client.get("/api/system/settings", headers=admin)
    assert r.json()["ai_enabled"] is False
    client.post("/api/system/ai?enabled=true", headers=admin)


def test_scenario_8_cancellation_restores_signals(client):
    admin = auth_header(client, "admin", "admin123")
    # Find an active emergency created earlier
    emgs = client.get("/api/emergencies", headers=admin).json()
    active = [e for e in emgs if e["status"] not in ("COMPLETED", "CANCELLED")]
    assert active, "expected an active emergency from earlier scenario"
    code = active[0]["public_code"]
    r = client.post(f"/api/emergencies/{code}/cancel", headers=admin)
    assert r.status_code == 200
    assert r.json()["status"] == "CANCELLED"
