"""ETA prediction engine.

Baseline algorithm: ETA = remaining_distance / effective_speed, adjusted for
configurable traffic delay and per-intersection delays. Intentionally simple and
transparent — this is a rule-based estimator, not a trained ML model.
"""
from __future__ import annotations

from dataclasses import dataclass

from app.ai_engine.traffic_engine import delay_factor, intersection_delay_seconds


@dataclass
class EtaResult:
    seconds: float
    remaining_distance_m: float
    assumed_speed_kmh: float

    @property
    def mm_ss(self) -> str:
        s = max(0, int(round(self.seconds)))
        return f"{s // 60:02d}:{s % 60:02d}"


# Default assumed speed for an emergency vehicle in urban traffic (km/h).
DEFAULT_EMERGENCY_SPEED_KMH = 45.0
MIN_SPEED_KMH = 10.0


def estimate(
    *,
    remaining_distance_m: float,
    current_speed_kmh: float | None,
    density: str = "MEDIUM",
    upcoming_intersections: int = 0,
) -> EtaResult:
    # Use measured speed when it's meaningful, otherwise the modelled default.
    if current_speed_kmh is not None and current_speed_kmh >= MIN_SPEED_KMH:
        base_speed = current_speed_kmh
    else:
        base_speed = DEFAULT_EMERGENCY_SPEED_KMH

    # Traffic reduces effective speed.
    effective_speed = max(MIN_SPEED_KMH, base_speed / delay_factor(density))
    base_seconds = remaining_distance_m / (effective_speed * 1000 / 3600)
    intersection_seconds = upcoming_intersections * intersection_delay_seconds(density)
    total = base_seconds + intersection_seconds
    return EtaResult(
        seconds=total,
        remaining_distance_m=remaining_distance_m,
        assumed_speed_kmh=effective_speed,
    )
