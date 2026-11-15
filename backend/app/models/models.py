"""SQLAlchemy ORM models for AEGIS FLOW.

Normalized schema with primary/foreign keys, indexes, timestamps and status
fields. Designed to work on both SQLite (dev) and PostgreSQL (prod).
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.db import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utcnow, onupdate=_utcnow
    )


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(128), default="")
    hashed_password: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(32), index=True)  # Role enum value
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    driver: Mapped["Driver | None"] = relationship(back_populates="user", uselist=False)


class Driver(Base, TimestampMixin):
    __tablename__ = "drivers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    driver_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    phone: Mapped[str] = mapped_column(String(32), default="")
    is_online: Mapped[bool] = mapped_column(Boolean, default=False)

    user: Mapped["User"] = relationship(back_populates="driver")
    ambulance: Mapped["Ambulance | None"] = relationship(
        back_populates="driver", uselist=False
    )


class Ambulance(Base, TimestampMixin):
    __tablename__ = "ambulances"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    driver_id: Mapped[int | None] = mapped_column(
        ForeignKey("drivers.id"), nullable=True, index=True
    )
    status: Mapped[str] = mapped_column(String(32), default="OFFLINE", index=True)

    # Last known GPS (denormalized for fast dashboard reads).
    last_lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    last_lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    last_speed_kmh: Mapped[float | None] = mapped_column(Float, nullable=True)
    last_gps_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    home_lat: Mapped[float] = mapped_column(Float, default=0.0)
    home_lng: Mapped[float] = mapped_column(Float, default=0.0)

    driver: Mapped["Driver | None"] = relationship(back_populates="ambulance")


class Hospital(Base, TimestampMixin):
    __tablename__ = "hospitals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(128))
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    capacity: Mapped[int] = mapped_column(Integer, default=10)


class Emergency(Base, TimestampMixin):
    __tablename__ = "emergencies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    public_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    reporter_name: Mapped[str] = mapped_column(String(128), default="")
    reporter_phone: Mapped[str] = mapped_column(String(32), default="")
    category: Mapped[str] = mapped_column(String(32), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    gps_accuracy_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    location_source: Mapped[str] = mapped_column(String(16), default="gps")  # gps|manual|sim
    status: Mapped[str] = mapped_column(String(32), default="RECEIVED", index=True)
    created_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"), nullable=True
    )

    assignment: Mapped["EmergencyAssignment | None"] = relationship(
        back_populates="emergency", uselist=False
    )


class EmergencyAssignment(Base, TimestampMixin):
    __tablename__ = "emergency_assignments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    emergency_id: Mapped[int] = mapped_column(
        ForeignKey("emergencies.id"), unique=True, index=True
    )
    ambulance_id: Mapped[int] = mapped_column(ForeignKey("ambulances.id"), index=True)
    hospital_id: Mapped[int | None] = mapped_column(
        ForeignKey("hospitals.id"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(32), default="PENDING", index=True)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    emergency: Mapped["Emergency"] = relationship(back_populates="assignment")
    route: Mapped["Route | None"] = relationship(
        back_populates="assignment", uselist=False
    )
    corridor: Mapped["Corridor | None"] = relationship(
        back_populates="assignment", uselist=False
    )


class GpsPing(Base):
    """Historical GPS tracking points for an ambulance."""

    __tablename__ = "gps_pings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ambulance_id: Mapped[int] = mapped_column(ForeignKey("ambulances.id"), index=True)
    assignment_id: Mapped[int | None] = mapped_column(
        ForeignKey("emergency_assignments.id"), nullable=True, index=True
    )
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    speed_kmh: Mapped[float | None] = mapped_column(Float, nullable=True)
    accuracy_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(16), default="gps")  # gps|sim
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utcnow, index=True
    )


class Route(Base, TimestampMixin):
    __tablename__ = "routes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    assignment_id: Mapped[int] = mapped_column(
        ForeignKey("emergency_assignments.id"), unique=True, index=True
    )
    # GeoJSON-style [[lng,lat], ...] stored as JSON text.
    geometry_json: Mapped[str] = mapped_column(Text, default="[]")
    alt_geometry_json: Mapped[str] = mapped_column(Text, default="[]")
    distance_m: Mapped[float] = mapped_column(Float, default=0.0)
    duration_s: Mapped[float] = mapped_column(Float, default=0.0)
    provider: Mapped[str] = mapped_column(String(16), default="osrm")  # osrm|simulated
    score: Mapped[float] = mapped_column(Float, default=0.0)

    assignment: Mapped["EmergencyAssignment"] = relationship(back_populates="route")
    intersections: Mapped[list["RouteIntersection"]] = relationship(
        back_populates="route", cascade="all, delete-orphan"
    )


class TrafficSignal(Base, TimestampMixin):
    __tablename__ = "traffic_signals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(128), default="")
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    state: Mapped[str] = mapped_column(String(32), default="NORMAL", index=True)
    # Simulated traffic density at this intersection.
    density: Mapped[str] = mapped_column(String(16), default="MEDIUM")
    manual_override: Mapped[bool] = mapped_column(Boolean, default=False)
    last_state_change: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class RouteIntersection(Base):
    """Join of a route to the traffic signals it passes, in order."""

    __tablename__ = "route_intersections"
    __table_args__ = (UniqueConstraint("route_id", "signal_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id"), index=True)
    signal_id: Mapped[int] = mapped_column(ForeignKey("traffic_signals.id"), index=True)
    sequence: Mapped[int] = mapped_column(Integer, default=0)
    # Distance from route start to this intersection along the route (m).
    distance_along_route_m: Mapped[float] = mapped_column(Float, default=0.0)
    passed: Mapped[bool] = mapped_column(Boolean, default=False)

    route: Mapped["Route"] = relationship(back_populates="intersections")
    signal: Mapped["TrafficSignal"] = relationship()


class SignalStateHistory(Base):
    __tablename__ = "signal_state_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    signal_id: Mapped[int] = mapped_column(ForeignKey("traffic_signals.id"), index=True)
    assignment_id: Mapped[int | None] = mapped_column(
        ForeignKey("emergency_assignments.id"), nullable=True
    )
    from_state: Mapped[str] = mapped_column(String(32))
    to_state: Mapped[str] = mapped_column(String(32))
    reason: Mapped[str] = mapped_column(String(128), default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utcnow, index=True
    )


class Corridor(Base, TimestampMixin):
    __tablename__ = "corridors"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    assignment_id: Mapped[int] = mapped_column(
        ForeignKey("emergency_assignments.id"), unique=True, index=True
    )
    active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    # Index of the current target intersection in the route sequence.
    active_target_sequence: Mapped[int | None] = mapped_column(Integer, nullable=True)

    assignment: Mapped["EmergencyAssignment"] = relationship(back_populates="corridor")


class SystemSetting(Base, TimestampMixin):
    __tablename__ = "system_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    key: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    value: Mapped[str] = mapped_column(String(255))


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    actor: Mapped[str] = mapped_column(String(64), default="system", index=True)
    action: Mapped[str] = mapped_column(String(128), index=True)
    target: Mapped[str] = mapped_column(String(128), default="")
    detail: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utcnow, index=True
    )
