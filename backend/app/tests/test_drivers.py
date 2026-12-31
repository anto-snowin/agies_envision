"""Admin-only driver registration."""
import pytest

from app.models import Ambulance, AuditLog, Driver, User
from app.services import audit
from app.tests.conftest import auth_header

PASSWORD = "a-long-driver-pass"


def _body(username, **overrides):
    return {
        "full_name": "New Driver", "username": username, "password": PASSWORD,
        "phone": "+910000000003", "home_lat": 12.95, "home_lng": 77.61, **overrides,
    }


def _counts(db):
    db.expire_all()
    return tuple(db.query(m).count() for m in (User, Driver, Ambulance))


def test_admin_creates_working_driver(client, db):
    admin = auth_header(client, "admin", "admin123")
    before = _counts(db)
    r = client.post("/api/drivers", headers=admin, json=_body("  New.Driver "))
    assert r.status_code == 201, r.text
    out = r.json()
    assert out["username"] == "new.driver"
    assert "password" not in r.text
    assert _counts(db) == tuple(n + 1 for n in before)

    amb = db.query(Ambulance).filter_by(code=out["ambulance_code"]).one()
    assert amb.driver.driver_code == out["driver_code"]
    assert amb.driver.user.username == "new.driver"
    assert (amb.home_lat, amb.home_lng) == (12.95, 77.61)
    entry = db.query(AuditLog).filter_by(action="driver.created", target=out["driver_code"]).one()
    assert entry.actor == "admin" and PASSWORD not in entry.detail

    # The account is usable: it signs in and its ambulance responds.
    drv = auth_header(client, "new.driver", PASSWORD)
    for online, expected in ((True, "AVAILABLE"), (False, "OFFLINE")):
        r = client.post("/api/driver/availability", headers=drv, json={"online": online})
        assert r.json()["ambulance_status"] == expected


def test_codes_do_not_repeat(client):
    admin = auth_header(client, "admin", "admin123")
    a, b = (client.post("/api/drivers", headers=admin, json=_body(u)).json() for u in ("code.a", "code.b"))
    assert a["driver_code"] != b["driver_code"]
    assert a["ambulance_code"] != b["ambulance_code"]


def test_requires_admin(client, db):
    before = _counts(db)
    drv = auth_header(client, "driver1", "driver123")
    assert client.post("/api/drivers", json=_body("sneaky")).status_code == 401
    assert client.post("/api/drivers", headers=drv, json=_body("sneaky")).status_code == 403
    assert _counts(db) == before


def test_duplicate_username_conflicts(client, db):
    admin = auth_header(client, "admin", "admin123")
    before = _counts(db)
    r = client.post("/api/drivers", headers=admin, json=_body("DRIVER1"))
    assert r.status_code == 409
    assert _counts(db) == before


@pytest.mark.parametrize("bad", [
    {"password": "short"},
    {"password": "é" * 40},  # 80 bytes: bcrypt would silently ignore the end
    {"username": "has space"},
    {"full_name": "   "},
    {"home_lat": 91},
])
def test_invalid_input_rejected(client, db, bad):
    admin = auth_header(client, "admin", "admin123")
    before = _counts(db)
    r = client.post("/api/drivers", headers=admin, json={**_body("invalid"), **bad})
    assert r.status_code == 422
    assert _counts(db) == before


def test_failure_part_way_leaves_nothing(client, db, monkeypatch):
    admin = auth_header(client, "admin", "admin123")
    before = _counts(db)

    def boom(*_, **__):
        raise RuntimeError("boom")

    monkeypatch.setattr(audit, "record", boom)
    with pytest.raises(RuntimeError):
        client.post("/api/drivers", headers=admin, json=_body("partial"))
    assert _counts(db) == before
