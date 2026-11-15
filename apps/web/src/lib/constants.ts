// Mirrors backend/app/core/constants.py — keep in sync.

export const EMERGENCY_CATEGORIES = [
  { value: "ROAD_ACCIDENT", label: "Road Accident", icon: "car" },
  { value: "MEDICAL", label: "Medical Emergency", icon: "heart-pulse" },
  { value: "FIRE", label: "Fire", icon: "flame" },
  { value: "OTHER", label: "Other", icon: "triangle-alert" },
] as const;

export const SIGNAL_STATE_COLORS: Record<string, string> = {
  NORMAL: "#64748b",
  PREPARING: "#f59e0b",
  PRIORITY_REQUESTED: "#eab308",
  PRIORITY_ACTIVE: "#22c55e",
  CLEARING: "#f59e0b",
  RESTORING: "#64748b",
  SAFE_MODE: "#ef4444",
};

export const LIGHT_COLORS: Record<string, string> = {
  RED: "#ef4444",
  YELLOW: "#f59e0b",
  GREEN: "#22c55e",
};

export const EMERGENCY_STATUS_LABELS: Record<string, string> = {
  RECEIVED: "Request received",
  WAITING: "Waiting for ambulance",
  ASSIGNED: "Ambulance assigned",
  EN_ROUTE_TO_PATIENT: "Ambulance approaching",
  AT_PATIENT: "Ambulance at location",
  EN_ROUTE_TO_HOSPITAL: "En route to hospital",
  APPROACHING: "Ambulance approaching",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
