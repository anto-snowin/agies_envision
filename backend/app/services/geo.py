"""Geospatial helper functions (distance, bearing, interpolation).

Uses geopy for accurate geodesic distance; falls back to a haversine
implementation so the module works even if geopy is unavailable.
"""
from __future__ import annotations

import math
from typing import List, Tuple

try:
    from geopy.distance import geodesic  # type: ignore

    def distance_m(a: Tuple[float, float], b: Tuple[float, float]) -> float:
        """Distance in metres between (lat, lng) points."""
        return float(geodesic(a, b).meters)

except Exception:  # pragma: no cover - fallback path

    def distance_m(a: Tuple[float, float], b: Tuple[float, float]) -> float:
        lat1, lon1 = a
        lat2, lon2 = b
        r = 6371000.0
        p1, p2 = math.radians(lat1), math.radians(lat2)
        dphi = math.radians(lat2 - lat1)
        dlmb = math.radians(lon2 - lon1)
        h = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
        return float(2 * r * math.asin(math.sqrt(h)))


Coord = Tuple[float, float]  # (lat, lng)


def path_length_m(path: List[Coord]) -> float:
    total = 0.0
    for i in range(1, len(path)):
        total += distance_m(path[i - 1], path[i])
    return total


def cumulative_distances(path: List[Coord]) -> List[float]:
    """Distance from start to each vertex along the path."""
    out = [0.0]
    for i in range(1, len(path)):
        out.append(out[-1] + distance_m(path[i - 1], path[i]))
    return out


def point_at_distance(path: List[Coord], target_m: float) -> Coord:
    """Interpolate a point `target_m` metres along the path. Clamps to ends."""
    if not path:
        return (0.0, 0.0)
    if target_m <= 0:
        return path[0]
    acc = 0.0
    for i in range(1, len(path)):
        seg = distance_m(path[i - 1], path[i])
        if acc + seg >= target_m:
            if seg == 0:
                return path[i]
            t = (target_m - acc) / seg
            lat = path[i - 1][0] + t * (path[i][0] - path[i - 1][0])
            lng = path[i - 1][1] + t * (path[i][1] - path[i - 1][1])
            return (lat, lng)
        acc += seg
    return path[-1]


def project_distance_along(path: List[Coord], point: Coord) -> float:
    """Approx distance from path start to the path point nearest `point`.

    Used to answer "how far along the route is the ambulance right now".
    """
    if not path:
        return 0.0
    cum = cumulative_distances(path)
    best_d = float("inf")
    best_along = 0.0
    for i in range(1, len(path)):
        a, b = path[i - 1], path[i]
        seg_len = distance_m(a, b)
        if seg_len == 0:
            continue
        # Projection parameter t in [0,1] via simple planar approximation.
        ax, ay = a[1], a[0]
        bx, by = b[1], b[0]
        px, py = point[1], point[0]
        t = ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (
            (bx - ax) ** 2 + (by - ay) ** 2 + 1e-12
        )
        t = max(0.0, min(1.0, t))
        proj = (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))
        d = distance_m(point, proj)
        if d < best_d:
            best_d = d
            best_along = cum[i - 1] + seg_len * t
    return best_along
