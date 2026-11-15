import { useCallback, useRef, useState } from "react";

export interface GeoFix {
  lat: number;
  lng: number;
  accuracy: number;
  source: "gps" | "manual";
  at: number;
}

interface GeoState {
  fix: GeoFix | null;
  error: string | null;
  loading: boolean;
  watching: boolean;
}

/**
 * Browser geolocation wrapper. Never fabricates coordinates — if the browser
 * denies or cannot provide a location, it reports an error and the UI falls
 * back to manual selection.
 */
export function useGeolocation() {
  const [state, setState] = useState<GeoState>({
    fix: null,
    error: null,
    loading: false,
    watching: false,
  });
  const watchId = useRef<number | null>(null);

  const capture = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState((s) => ({ ...s, error: "Geolocation not supported on this device." }));
      return;
    }
    setState((s) => ({ ...s, loading: true, error: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState({
          fix: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            source: "gps",
            at: Date.now(),
          },
          error: null,
          loading: false,
          watching: false,
        });
      },
      (err) => {
        setState((s) => ({
          ...s,
          loading: false,
          error:
            err.code === err.PERMISSION_DENIED
              ? "Location permission denied. Select your location on the map instead."
              : "Could not get GPS location. Try again or set it manually.",
        }));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }, []);

  const startWatch = useCallback(
    (onFix: (f: GeoFix) => void, intervalMsHint = 3000) => {
      if (!("geolocation" in navigator)) {
        setState((s) => ({ ...s, error: "Geolocation not supported." }));
        return;
      }
      if (watchId.current != null) return;
      setState((s) => ({ ...s, watching: true, error: null }));
      watchId.current = navigator.geolocation.watchPosition(
        (pos) => {
          const f: GeoFix = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            source: "gps",
            at: Date.now(),
          };
          setState((s) => ({ ...s, fix: f }));
          onFix(f);
        },
        (err) => {
          setState((s) => ({
            ...s,
            error:
              err.code === err.PERMISSION_DENIED
                ? "Location permission denied."
                : "GPS error while tracking.",
          }));
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    },
    [],
  );

  const stopWatch = useCallback(() => {
    if (watchId.current != null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }
    setState((s) => ({ ...s, watching: false }));
  }, []);

  const setManual = useCallback((lat: number, lng: number) => {
    setState((s) => ({
      ...s,
      fix: { lat, lng, accuracy: 0, source: "manual", at: Date.now() },
      error: null,
    }));
  }, []);

  return { ...state, capture, startWatch, stopWatch, setManual };
}
