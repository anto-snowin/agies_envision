export interface Stats {
  total_emergencies: number;
  active_emergencies: number;
  available_ambulances: number;
  assigned_ambulances: number;
  active_corridors: number;
  active_priorities: number;
  ai_enabled: boolean;
  simulation_paused: boolean;
  system_health: string;
}

export interface EmergencyRow {
  id: number;
  public_code: string;
  category: string;
  status: string;
  lat: number;
  lng: number;
  location_source: string;
  created_at: string;
  assignment_id: number | null;
  ambulance_id: number | null;
}

export interface AmbulanceRow {
  id: number;
  code: string;
  status: string;
  lat: number | null;
  lng: number | null;
  speed_kmh: number | null;
  gps_fresh: boolean;
  last_gps_at: string | null;
}

export interface SignalRow {
  id: number;
  code: string;
  name: string;
  lat: number;
  lng: number;
  state: string;
  light: string;
  density: string;
  manual_override: boolean;
  last_state_change?: string;
}

export interface RouteRow {
  assignment_id: number;
  emergency_public_code: string;
  ambulance_id: number;
  geometry: [number, number][];
  alt_geometry: [number, number][];
  distance_m: number;
  duration_s: number;
  provider: string;
  active_target_sequence: number | null;
  intersections: {
    signal_id: number;
    sequence: number;
    distance_along_route_m: number;
    passed: boolean;
  }[];
}

export interface Snapshot {
  generated_at: string;
  stats: Stats;
  emergencies: EmergencyRow[];
  ambulances: AmbulanceRow[];
  signals: SignalRow[];
  routes: RouteRow[];
}

export interface WsMessage {
  event: string;
  data: any;
}
