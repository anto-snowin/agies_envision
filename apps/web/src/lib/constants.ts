// Mirrors backend/app/core/constants.py — keep in sync.

export const EMERGENCY_CATEGORIES = [
  { value: "ROAD_ACCIDENT", label: "Road Accident", icon: "car" },
  { value: "MEDICAL", label: "Medical Emergency", icon: "heart-pulse" },
  { value: "FIRE", label: "Fire", icon: "flame" },
  { value: "OTHER", label: "Other", icon: "triangle-alert" },
] as const;

/**
 * Signal-state fills, drawn from the AEGIS palette in tailwind.config.js.
 *
 * Each fill is paired with a foreground in SIGNAL_STATE_ON_COLORS rather than
 * assuming white text: several of these fills are light, and white-on-amber
 * would be unreadable. Every pairing here clears 4.5:1.
 */
export const SIGNAL_STATE_COLORS: Record<string, string> = {
  NORMAL: "#5c5c66",
  PREPARING: "#ffb300",
  PRIORITY_REQUESTED: "#7c48f0",
  PRIORITY_ACTIVE: "#19c37d",
  CLEARING: "#19d3e3",
  RESTORING: "#2a2a30",
  SAFE_MODE: "#dd2d0e",
};

/** Readable text colour for each SIGNAL_STATE_COLORS fill. */
export const SIGNAL_STATE_ON_COLORS: Record<string, string> = {
  NORMAL: "#ffffff",
  PREPARING: "#0b0b0d",
  PRIORITY_REQUESTED: "#ffffff",
  PRIORITY_ACTIVE: "#0b0b0d",
  CLEARING: "#0b0b0d",
  RESTORING: "#ffffff",
  SAFE_MODE: "#ffffff",
};

/** Traffic-light bulb colours. Decorative only; state is also given as text. */
export const LIGHT_COLORS: Record<string, string> = {
  RED: "#dd2d0e",
  YELLOW: "#ffb300",
  GREEN: "#19c37d",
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

/**
 * Seeded demo logins, pre-filled by the dev server only. Production builds get
 * null, so the credentials are not shipped in the public bundle.
 */
export const DEMO_LOGINS = (import.meta as any).env.DEV
  ? {
      admin: { username: "admin", password: "admin123" },
      driver: { username: "driver1", password: "driver123" },
    }
  : null;
