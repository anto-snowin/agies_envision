"""Pytest fixtures: isolated temp DB + seeded demo data + TestClient.

The engine background loop is neutralised during tests by setting a very large
tick interval, so corridor logic is exercised deterministically via direct
calls instead of the timer.
"""
import os
import tempfile

# Must be set BEFORE importing the app so config/engine bind to the temp DB.
_tmp_db = os.path.join(tempfile.gettempdir(), "aegis_test.db")
if os.path.exists(_tmp_db):
    try:
        os.remove(_tmp_db)
    except OSError:
        pass
os.environ["AEGIS_DATABASE_URL"] = f"sqlite:///{_tmp_db}"
os.environ["AEGIS_CORRIDOR_TICK_SECONDS"] = "3600"  # effectively disable the loop
os.environ["AEGIS_ROUTING_ENABLED"] = "false"       # deterministic simulated routes

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.constants import AmbulanceStatus, Role, TrafficDensity  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.database.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Ambulance, Driver, Hospital, TrafficSignal, User  # noqa: E402
from app.services import settings_store  # noqa: E402


def _seed(db):
    admin = User(username="admin", full_name="Admin", hashed_password=hash_password("admin123"), role=Role.ADMIN.value)
    du = User(username="driver1", full_name="Driver One", hashed_password=hash_password("driver123"), role=Role.AMBULANCE_DRIVER.value)
    db.add_all([admin, du])
    db.commit()
    drv = Driver(user_id=du.id, driver_code="DRV-001")
    db.add(drv)
    db.commit()
    amb = Ambulance(code="AMB-101", driver_id=drv.id, status=AmbulanceStatus.OFFLINE.value,
                    home_lat=12.9719, home_lng=77.5937, last_lat=12.9719, last_lng=77.5937)
    db.add(amb)
    db.add(Hospital(name="Test Hospital", lat=12.9611, lng=77.6030))
    db.commit()
    # Signals along the straight simulated route from home to a patient point.
    pts = [(12.9700, 77.5990), (12.9650, 77.6060), (12.9600, 77.6120)]
    for i, (lat, lng) in enumerate(pts, 1):
        db.add(TrafficSignal(code=f"SIG-{i:02d}", name=f"Junction {i}", lat=lat, lng=lng,
                             density=TrafficDensity.MEDIUM.value))
    db.commit()
    settings_store.ensure_defaults(db)


@pytest.fixture(scope="session")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        _seed(db)
    finally:
        db.close()
    with TestClient(app) as c:
        yield c


@pytest.fixture
def db():
    s = SessionLocal()
    try:
        yield s
    finally:
        s.close()


def auth_header(client, username, password):
    r = client.post("/api/auth/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}
