"""Shared enums and constant values for AEGIS FLOW.

Mirrored on the frontend in apps/web/src/lib/constants.ts — keep in sync.
"""
from __future__ import annotations

from enum import Enum


class Role(str, Enum):
    PUBLIC_USER = "PUBLIC_USER"
    AMBULANCE_DRIVER = "AMBULANCE_DRIVER"
    ADMIN = "ADMIN"


class EmergencyCategory(str, Enum):
    ROAD_ACCIDENT = "ROAD_ACCIDENT"
    MEDICAL = "MEDICAL"
    FIRE = "FIRE"
    OTHER = "OTHER"


class EmergencyStatus(str, Enum):
    RECEIVED = "RECEIVED"              # request received, no ambulance yet
    WAITING = "WAITING"               # waiting for ambulance
    ASSIGNED = "ASSIGNED"             # ambulance assigned, not yet moving
    EN_ROUTE_TO_PATIENT = "EN_ROUTE_TO_PATIENT"
    AT_PATIENT = "AT_PATIENT"
    EN_ROUTE_TO_HOSPITAL = "EN_ROUTE_TO_HOSPITAL"
    APPROACHING = "APPROACHING"       # ambulance approaching (generic)
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class AmbulanceStatus(str, Enum):
    OFFLINE = "OFFLINE"
    AVAILABLE = "AVAILABLE"
    ASSIGNED = "ASSIGNED"
    EN_ROUTE = "EN_ROUTE"
    BUSY = "BUSY"


class AssignmentStatus(str, Enum):
    PENDING = "PENDING"       # offered to driver
    ACCEPTED = "ACCEPTED"
    REJECTED = "REJECTED"
    EN_ROUTE_TO_PATIENT = "EN_ROUTE_TO_PATIENT"
    AT_PATIENT = "AT_PATIENT"
    EN_ROUTE_TO_HOSPITAL = "EN_ROUTE_TO_HOSPITAL"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class TrafficDensity(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    SEVERE = "SEVERE"


# Multiplier applied to free-flow travel time per density level.
TRAFFIC_DELAY_FACTOR = {
    TrafficDensity.LOW: 1.0,
    TrafficDensity.MEDIUM: 1.25,
    TrafficDensity.HIGH: 1.6,
    TrafficDensity.SEVERE: 2.2,
}


class SignalState(str, Enum):
    NORMAL = "NORMAL"
    PREPARING = "PREPARING"
    PRIORITY_REQUESTED = "PRIORITY_REQUESTED"
    PRIORITY_ACTIVE = "PRIORITY_ACTIVE"
    CLEARING = "CLEARING"
    RESTORING = "RESTORING"
    SAFE_MODE = "SAFE_MODE"


# The physical light shown for each controller state (simulated).
SIGNAL_LIGHT = {
    SignalState.NORMAL: "RED",            # cross-traffic default; cycles in sim
    SignalState.PREPARING: "RED",
    SignalState.PRIORITY_REQUESTED: "YELLOW",
    SignalState.PRIORITY_ACTIVE: "GREEN",
    SignalState.CLEARING: "YELLOW",
    SignalState.RESTORING: "RED",
    SignalState.SAFE_MODE: "RED",
}


class WSEvent(str, Enum):
    EMERGENCY_CREATED = "emergency.created"
    EMERGENCY_UPDATED = "emergency.updated"
    AMBULANCE_ASSIGNED = "ambulance.assigned"
    AMBULANCE_LOCATION_UPDATED = "ambulance.location.updated"
    AMBULANCE_STATUS_UPDATED = "ambulance.status.updated"
    ROUTE_UPDATED = "route.updated"
    CORRIDOR_UPDATED = "corridor.updated"
    SIGNAL_UPDATED = "signal.updated"
    SYSTEM_STATUS_UPDATED = "system.status.updated"
    SNAPSHOT = "system.snapshot"
