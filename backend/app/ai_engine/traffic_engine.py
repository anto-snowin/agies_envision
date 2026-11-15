"""Traffic density analysis (simulated).

For the prototype, traffic density is configurable per intersection and NOT
derived from live traffic feeds. All values returned here are clearly labelled
`simulated` so they are never mistaken for real traffic data.
"""
from __future__ import annotations

from app.core.constants import TRAFFIC_DELAY_FACTOR, TrafficDensity


def delay_factor(density: str) -> float:
    try:
        return TRAFFIC_DELAY_FACTOR[TrafficDensity(density)]
    except (ValueError, KeyError):
        return 1.0


def intersection_delay_seconds(density: str) -> float:
    """Modelled extra delay (seconds) a signal adds under given density."""
    base = 8.0
    return base * (delay_factor(density) - 1.0 + 0.5)


def describe(density: str) -> dict:
    return {
        "density": density,
        "delay_factor": delay_factor(density),
        "source": "simulated",  # never claim this is live data
    }
