"""Seed fictional demo data for AEGIS.

All data here is FICTIONAL and for hackathon demonstration only. Traffic signals
are placed on the actual computed route geometry so the corridor demo works
reliably whether OSRM or the simulated router is used.

Run:  python -m app.database.seed          (keeps existing rows if present)
      python -m app.database.seed --reset  (drops & recreates all tables)
"""
from __future__ import annotations

import argparse
import asyncio
import logging

from app.ai_engine import route_engine
from app.core.config import settings
from app.core.constants import AmbulanceStatus, Role, TrafficDensity
from app.core.security import hash_password
from app.database.db import Base, SessionLocal, engine, init_db
from app.models import Ambulance, Driver, Hospital, TrafficSignal, User
from app.services import settings_store
from app.services.geo import point_at_distance, path_length_m

logger = logging.getLogger("aegis.seed")
logging.basicConfig(level=logging.INFO)

# --- Fictional demo geography (Bengaluru, India) ---
AMBULANCE_HOME = (12.9719, 77.5937)   # near MG Road
PATIENT_DEMO = (12.9533, 77.6210)     # Indiranagar-ish
HOSPITAL = (12.9611, 77.6030)         # between the two

DEMO_USERS = [
    # username, password, full_name, role
    ("admin", settings.admin_password, "Command Admin", Role.ADMIN.value),
    ("driver1", settings.driver_password, "Ravi Kumar", Role.AMBULANCE_DRIVER.value),
    ("driver2", settings.driver_password, "Asha Nair", Role.AMBULANCE_DRIVER.value),
]


async def _signal_points() -> list[tuple[float, float]]:
    """Compute the home->patient and patient->hospital routes and return signal
    coordinates placed along the actual geometry."""
    leg1 = await route_engine.compute_route(AMBULANCE_HOME, PATIENT_DEMO)
    leg2 = await route_engine.compute_route(PATIENT_DEMO, HOSPITAL)
    pts: list[tuple[float, float]] = []
    for leg, fractions in ((leg1, (0.3, 0.55, 0.8)), (leg2, (0.4, 0.75))):
        total = path_length_m(leg.geometry)
        for f in fractions:
            pts.append(point_at_distance(leg.geometry, total * f))
    return pts


async def seed(reset: bool = False) -> None:
    if reset:
        logger.info("Dropping all tables...")
        Base.metadata.drop_all(bind=engine)
    init_db()

    db = SessionLocal()
    try:
        settings_store.ensure_defaults(db)

        # Users + drivers + ambulances
        if db.query(User).count() == 0:
            users: dict[str, User] = {}
            for username, pw, name, role in DEMO_USERS:
                u = User(
                    username=username,
                    full_name=name,
                    hashed_password=hash_password(pw),
                    role=role,
                    is_active=True,
                )
                db.add(u)
                users[username] = u
            db.commit()

            # Drivers + ambulances
            d1 = Driver(user_id=users["driver1"].id, driver_code="DRV-001", phone="+910000000001")
            d2 = Driver(user_id=users["driver2"].id, driver_code="DRV-002", phone="+910000000002")
            db.add_all([d1, d2])
            db.commit()

            # Ambulances start OFFLINE; a driver going online makes them
            # AVAILABLE and dispatchable (matches the real driver workflow).
            amb1 = Ambulance(
                code="AMB-101", driver_id=d1.id, status=AmbulanceStatus.OFFLINE.value,
                home_lat=AMBULANCE_HOME[0], home_lng=AMBULANCE_HOME[1],
                last_lat=AMBULANCE_HOME[0], last_lng=AMBULANCE_HOME[1],
            )
            amb2 = Ambulance(
                code="AMB-102", driver_id=d2.id, status=AmbulanceStatus.OFFLINE.value,
                home_lat=AMBULANCE_HOME[0] + 0.004, home_lng=AMBULANCE_HOME[1] + 0.004,
                last_lat=AMBULANCE_HOME[0] + 0.004, last_lng=AMBULANCE_HOME[1] + 0.004,
            )
            db.add_all([amb1, amb2])
            db.commit()
            logger.info("Seeded users, drivers and ambulances.")
        else:
            logger.info("Users already present; skipping user seed.")

        # Hospitals
        if db.query(Hospital).count() == 0:
            db.add_all([
                Hospital(name="City General Hospital", lat=HOSPITAL[0], lng=HOSPITAL[1], capacity=20),
                Hospital(name="Metro Trauma Centre", lat=HOSPITAL[0] + 0.01, lng=HOSPITAL[1] - 0.008, capacity=12),
            ])
            db.commit()
            logger.info("Seeded hospitals.")

        # Traffic signals along the demo corridor
        if db.query(TrafficSignal).count() == 0:
            pts = await _signal_points()
            densities = [
                TrafficDensity.HIGH.value, TrafficDensity.SEVERE.value,
                TrafficDensity.MEDIUM.value, TrafficDensity.HIGH.value,
                TrafficDensity.MEDIUM.value,
            ]
            for i, (lat, lng) in enumerate(pts, start=1):
                db.add(TrafficSignal(
                    code=f"SIG-{i:02d}",
                    name=f"Junction {i}",
                    lat=lat, lng=lng,
                    density=densities[(i - 1) % len(densities)],
                ))
            db.commit()
            logger.info("Seeded %d traffic signals on the demo corridor.", len(pts))
        else:
            logger.info("Signals already present; skipping signal seed.")

        logger.info("Seed complete.")
        logger.info(
            "Logins: admin, driver1, driver2 (passwords from AEGIS_ADMIN_PASSWORD "
            "and AEGIS_DRIVER_PASSWORD; development defaults are in the README)"
        )
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true", help="drop & recreate tables")
    args = parser.parse_args()
    asyncio.run(seed(reset=args.reset))


if __name__ == "__main__":
    main()
