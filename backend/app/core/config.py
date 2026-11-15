"""Application configuration loaded from environment variables.

Secrets are never hardcoded in application flows. See .env.example at the repo
root for all configurable values.
"""
from __future__ import annotations

from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_prefix="AEGIS_", extra="ignore"
    )

    # --- App ---
    app_name: str = "AEGIS FLOW"
    environment: str = "development"
    debug: bool = True

    # --- Security ---
    # NOTE: override in production via AEGIS_SECRET_KEY. This default is for
    # local hackathon development only and must NOT be used in production.
    secret_key: str = "dev-only-insecure-change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 720  # 12h for convenient demos

    # --- Database ---
    database_url: str = "sqlite:///./aegis_flow.db"

    # --- CORS ---
    cors_origins: str = "*"  # comma separated; "*" allowed only in dev

    # --- Routing ---
    # Public OSRM demo server. If unreachable, the route engine falls back to a
    # clearly-labelled straight-line simulation.
    osrm_base_url: str = "https://router.project-osrm.org"
    routing_enabled: bool = True
    routing_timeout_seconds: float = 6.0

    # --- Corridor / signal engine tuning ---
    corridor_tick_seconds: float = 1.0
    prepare_distance_m: float = 600.0       # start PREPARING within this range
    priority_distance_m: float = 250.0      # request priority within this range
    cleared_distance_m: float = 60.0        # considered past intersection beyond
    gps_stale_seconds: float = 8.0          # GPS older than this = stale
    hysteresis_count: int = 2               # consecutive confirmations required
    route_switch_threshold_seconds: float = 90.0  # avoid flapping routes

    # --- Signal timing (simulated, seconds) ---
    min_green_seconds: float = 5.0
    yellow_seconds: float = 3.0
    all_red_clearance_seconds: float = 2.0

    @property
    def cors_origin_list(self) -> List[str]:
        if self.cors_origins.strip() == "*":
            return ["*"]
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
