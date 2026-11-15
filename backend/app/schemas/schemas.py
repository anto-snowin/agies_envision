"""Pydantic request/response schemas with validation."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.core.constants import EmergencyCategory


# ---------- Auth ----------
class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    username: str
    full_name: str = ""


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    full_name: str
    role: str


# ---------- Emergency ----------
class EmergencyCreate(BaseModel):
    reporter_name: str = Field(default="", max_length=128)
    reporter_phone: str = Field(default="", max_length=32)
    category: EmergencyCategory
    description: str = Field(default="", max_length=1000)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    gps_accuracy_m: Optional[float] = Field(default=None, ge=0)
    location_source: str = Field(default="gps")


class EmergencyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    public_code: str
    reporter_name: str
    category: str
    description: str
    lat: float
    lng: float
    gps_accuracy_m: Optional[float]
    location_source: str
    status: str
    created_at: datetime


# ---------- GPS ----------
class GpsUpdate(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    speed_kmh: Optional[float] = Field(default=None, ge=0)
    accuracy_m: Optional[float] = Field(default=None, ge=0)
    source: str = Field(default="gps")  # gps|sim


# ---------- Assignment / driver actions ----------
class AssignmentDecision(BaseModel):
    accept: bool


class AmbulanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    status: str
    last_lat: Optional[float]
    last_lng: Optional[float]
    last_speed_kmh: Optional[float]
    last_gps_at: Optional[datetime]


# ---------- Signals ----------
class SignalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    name: str
    lat: float
    lng: float
    state: str
    density: str
    manual_override: bool


class SignalOverride(BaseModel):
    state: Optional[str] = None
    density: Optional[str] = None
    manual_override: Optional[bool] = None


# ---------- System ----------
class SystemSettingUpdate(BaseModel):
    key: str
    value: str
