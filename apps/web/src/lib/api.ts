// Centralised API client. All backend calls go through here so failures are
// handled consistently. Never hardcodes fake responses.

export const API_BASE: string =
  (import.meta as any).env?.VITE_API_BASE?.replace(/\/$/, "") ||
  `${window.location.protocol}//${window.location.hostname}:8000`;

const TOKEN_KEY = "aegis_token";
const ROLE_KEY = "aegis_role";
const NAME_KEY = "aegis_name";

export function saveAuth(token: string, role: string, name: string) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ROLE_KEY, role);
  localStorage.setItem(NAME_KEY, name);
}
export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(NAME_KEY);
}
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function getRole(): string | null {
  return localStorage.getItem(ROLE_KEY);
}
export function getName(): string | null {
  return localStorage.getItem(NAME_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  auth = false,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  let resp: Response;
  try {
    resp = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (e) {
    throw new ApiError(0, "Cannot reach the AEGIS server. Is the backend running?");
  }
  if (!resp.ok) {
    let detail = `Request failed (${resp.status})`;
    try {
      const body = await resp.json();
      // Validation errors (422) arrive as a list rather than a string.
      detail = Array.isArray(body.detail)
        ? body.detail.map((d: any) => `${d.loc?.at(-1) ?? "input"}: ${d.msg}`).join("; ")
        : body.detail || detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(resp.status, detail);
  }
  if (resp.status === 204) return undefined as T;
  return (await resp.json()) as T;
}

export interface NewDriver {
  full_name: string;
  username: string;
  password: string;
  phone: string;
  home_lat: number;
  home_lng: number;
}

export interface CreatedDriver {
  username: string;
  full_name: string;
  driver_code: string;
  ambulance_code: string;
}

export const api = {
  health: () => request<{ status: string }>("/api/health"),

  login: (username: string, password: string) =>
    request<{ access_token: string; role: string; username: string; full_name: string }>(
      "/api/auth/login",
      { method: "POST", body: JSON.stringify({ username, password }) },
    ),

  // Emergency
  createEmergency: (body: any) =>
    request<any>("/api/emergencies", { method: "POST", body: JSON.stringify(body) }),
  emergencyStatus: (code: string) =>
    request<any>(`/api/emergencies/${code}/status`),
  listEmergencies: () => request<any[]>("/api/emergencies", {}, true),
  cancelEmergency: (code: string) =>
    request<any>(`/api/emergencies/${code}/cancel`, { method: "POST" }, true),

  // Driver
  driverAssignment: () => request<any>("/api/driver/assignment", {}, true),
  setAvailability: (online: boolean) =>
    request<any>("/api/driver/availability", { method: "POST", body: JSON.stringify({ online }) }, true),
  decide: (id: number, accept: boolean) =>
    request<any>(`/api/driver/assignments/${id}/decision`, { method: "POST", body: JSON.stringify({ accept }) }, true),
  driverAction: (id: number, action: string) =>
    request<any>(`/api/driver/assignments/${id}/action`, { method: "POST", body: JSON.stringify({ action }) }, true),
  startSim: (id: number, speed_kmh = 45) =>
    request<any>(`/api/driver/assignments/${id}/simulate`, { method: "POST", body: JSON.stringify({ speed_kmh }) }, true),
  stopSim: (id: number) =>
    request<any>(`/api/driver/assignments/${id}/simulate/stop`, { method: "POST" }, true),
  postGps: (body: any) =>
    request<any>("/api/gps", { method: "POST", body: JSON.stringify(body) }, true),

  // Admin / system
  createDriver: (body: NewDriver) =>
    request<CreatedDriver>("/api/drivers", { method: "POST", body: JSON.stringify(body) }, true),
  snapshot: () => request<any>("/api/system/snapshot", {}, true),
  systemSettings: () => request<any>("/api/system/settings", {}, true),
  toggleAi: (enabled: boolean) =>
    request<any>(`/api/system/ai?enabled=${enabled}`, { method: "POST" }, true),
  pauseSim: (paused: boolean) =>
    request<any>(`/api/system/simulation/pause?paused=${paused}`, { method: "POST" }, true),
  auditLog: () => request<any[]>("/api/system/audit", {}, true),

  // Signals
  listSignals: () => request<any[]>("/api/signals", {}, true),
  overrideSignal: (code: string, body: any) =>
    request<any>(`/api/signals/${code}/override`, { method: "POST", body: JSON.stringify(body) }, true),
};

export function wsUrl(scope?: string): string {
  const base = API_BASE.replace(/^http/, "ws");
  const token = getToken();
  const params = new URLSearchParams();
  if (token) params.set("token", token);
  if (scope) params.set("scope", scope);
  return `${base}/ws?${params.toString()}`;
}
