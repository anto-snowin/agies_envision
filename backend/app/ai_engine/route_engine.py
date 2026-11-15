"""Route engine.

Computes a driving route between two points. Uses the public OSRM API when
reachable; otherwise returns a clearly-labelled straight-line SIMULATED route so
offline demos still work. The `provider` field always states which was used —
simulated data is never presented as real routing output.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import List, Tuple

import httpx

from app.core.config import settings
from app.services.geo import Coord, path_length_m

logger = logging.getLogger("aegis.route")


@dataclass
class RouteResult:
    # geometry is [(lat, lng), ...]
    geometry: List[Coord]
    distance_m: float
    duration_s: float
    provider: str  # "osrm" | "simulated"
    alternatives: List[List[Coord]] = field(default_factory=list)


def _interpolate(a: Coord, b: Coord, n: int) -> List[Coord]:
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
    return pts


def _simulated_route(start: Coord, end: Coord) -> RouteResult:
    geom = _interpolate(start, end, 24)
    dist = path_length_m(geom)
    # Assume ~35 km/h average urban speed for a simulated baseline.
    duration = dist / (35_000 / 3600)
    logger.warning("Using SIMULATED straight-line route (OSRM unavailable).")
    return RouteResult(
        geometry=geom, distance_m=dist, duration_s=duration, provider="simulated"
    )


async def compute_route(start: Coord, end: Coord) -> RouteResult:
    """Compute a route from start to end (both (lat, lng)).

    Falls back to a simulated route when routing is disabled or OSRM fails.
    """
    if not settings.routing_enabled:
        return _simulated_route(start, end)

    # OSRM expects lng,lat ordering.
    coords = f"{start[1]},{start[0]};{end[1]},{end[0]}"
    url = f"{settings.osrm_base_url}/route/v1/driving/{coords}"
    params = {"overview": "full", "geometries": "geojson", "alternatives": "true"}
    try:
        async with httpx.AsyncClient(timeout=settings.routing_timeout_seconds) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()
        if data.get("code") != "Ok" or not data.get("routes"):
            raise ValueError(f"OSRM returned {data.get('code')}")
        routes = data["routes"]
        primary = routes[0]
        geom = [(c[1], c[0]) for c in primary["geometry"]["coordinates"]]
        alts = [
            [(c[1], c[0]) for c in r["geometry"]["coordinates"]] for r in routes[1:]
        ]
        return RouteResult(
            geometry=geom,
            distance_m=float(primary["distance"]),
            duration_s=float(primary["duration"]),
            provider="osrm",
            alternatives=alts,
        )
    except Exception as exc:  # network error, timeout, bad response
        logger.warning("OSRM request failed (%s); falling back to simulated.", exc)
        return _simulated_route(start, end)


def score_route(distance_m: float, duration_s: float, n_intersections: int,
                traffic_penalty_s: float) -> float:
    """Documented scoring formula (lower is better).

    score = effective_travel_time + intersection_penalty
    where effective_travel_time = duration + traffic_penalty, and each
    intersection adds a small fixed delay to discourage routes with many stops.
    """
    intersection_penalty = n_intersections * 12.0  # ~12s modelled per signal
    return duration_s + traffic_penalty_s + intersection_penalty


def choose_best(primary: RouteResult, current_best_duration: float | None = None) -> bool:
    """Decide whether to switch to `primary` from an existing route.

    Returns True only if the improvement exceeds the configured threshold,
    preventing flapping caused by minor ETA differences.
    """
    if current_best_duration is None:
        return True
    improvement = current_best_duration - primary.duration_s
    return improvement > settings.route_switch_threshold_seconds
