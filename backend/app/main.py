"""AEGIS FastAPI application entrypoint."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import auth, driver, drivers, emergencies, gps, signals, system, ws
from app.core.config import settings
from app.database.db import SessionLocal, init_db
from app.services import engine_runtime, settings_store

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("aegis")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure schema + default settings exist, then start the engine.
    init_db()
    db = SessionLocal()
    try:
        settings_store.ensure_defaults(db)
    finally:
        db.close()
    engine_runtime.start()
    logger.info("AEGIS backend started (env=%s)", settings.environment)
    yield
    # Shutdown: stop the background loop cleanly.
    await engine_runtime.stop()
    logger.info("AEGIS backend stopped")


app = FastAPI(
    title="AEGIS API",
    version="0.1.0",
    description="AI-Powered Emergency Vehicle Priority & Traffic Corridor Management",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(emergencies.router)
app.include_router(driver.router)
app.include_router(drivers.router)
app.include_router(gps.router)
app.include_router(signals.router)
app.include_router(system.router)
app.include_router(ws.router)


@app.get("/api/health", tags=["health"])
def health():
    return {"status": "ok", "service": settings.app_name, "version": "0.1.0"}


@app.get("/", tags=["health"])
def root():
    return {"service": settings.app_name, "docs": "/docs", "health": "/api/health"}
