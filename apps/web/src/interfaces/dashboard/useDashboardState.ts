import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { useWebSocket } from "../../lib/useWebSocket";
import type { Snapshot, SignalRow, AmbulanceRow, WsMessage } from "../../lib/types";

/**
 * Maintains the full dashboard snapshot. Seeds from REST, then applies live
 * WebSocket events. Falls back to periodic REST polling if the socket drops,
 * so the dashboard keeps working even without a live connection.
 */
export function useDashboardState() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [corridors, setCorridors] = useState<Record<number, any>>({});
  const snapRef = useRef<Snapshot | null>(null);
  snapRef.current = snap;

  const reloadSnapshot = useCallback(async () => {
    try {
      const s = await api.snapshot();
      setSnap(s);
    } catch {
      /* keep last */
    }
  }, []);

  const apply = useCallback((msg: WsMessage) => {
    const s = snapRef.current;
    if (msg.event === "system.snapshot") {
      setSnap(msg.data);
      return;
    }
    if (!s) return;
    const next: Snapshot = { ...s };

    switch (msg.event) {
      case "signal.updated": {
        next.signals = s.signals.map((sig) =>
          sig.id === msg.data.id ? { ...sig, ...msg.data } : sig,
        );
        next.stats = {
          ...s.stats,
          active_priorities: next.signals.filter(
            (x) => x.state === "PRIORITY_ACTIVE" || x.state === "PRIORITY_REQUESTED",
          ).length,
        };
        break;
      }
      case "ambulance.location.updated": {
        next.ambulances = s.ambulances.map((a) =>
          a.id === msg.data.ambulance_id
            ? { ...a, lat: msg.data.lat, lng: msg.data.lng, speed_kmh: msg.data.speed_kmh, gps_fresh: true }
            : a,
        );
        break;
      }
      case "corridor.updated": {
        setCorridors((c) => ({ ...c, [msg.data.assignment_id]: msg.data }));
        // reflect target sequence on the matching route
        next.routes = s.routes.map((r) =>
          r.assignment_id === msg.data.assignment_id
            ? { ...r, active_target_sequence: msg.data.active_target_sequence }
            : r,
        );
        break;
      }
      case "emergency.created":
      case "emergency.updated":
      case "ambulance.assigned":
      case "ambulance.status.updated":
      case "route.updated":
      case "system.status.updated":
        // These change structural data; a snapshot reload keeps it consistent.
        reloadSnapshot();
        return;
      default:
        return;
    }
    setSnap(next);
  }, [reloadSnapshot]);

  const { connected } = useWebSocket(apply);

  // Initial load + fallback polling when disconnected.
  useEffect(() => {
    reloadSnapshot();
  }, [reloadSnapshot]);

  useEffect(() => {
    if (connected) return;
    const t = setInterval(reloadSnapshot, 4000);
    return () => clearInterval(t);
  }, [connected, reloadSnapshot]);

  return { snap, corridors, connected, reloadSnapshot };
}
