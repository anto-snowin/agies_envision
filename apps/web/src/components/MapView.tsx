import { MapContainer, TileLayer, Marker, Polyline, CircleMarker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { Fragment, useEffect } from "react";
import type { AmbulanceRow, SignalRow, RouteRow, EmergencyRow } from "../lib/types";
import { SIGNAL_STATE_COLORS } from "../lib/constants";

// Build a divIcon so we don't depend on image assets that break in bundlers.
function emoji(html: string, size = 34) {
  return L.divIcon({
    html: `<div style="font-size:${size - 8}px;line-height:${size}px;text-align:center;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))">${html}</div>`,
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const AMB_ICON = emoji("🚑", 36);
const PATIENT_ICON = emoji("📍", 34);
const HOSPITAL_ICON = emoji("🏥", 34);

function Recenter({ center }: { center: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, map.getZoom(), { animate: true });
  }, [center?.[0], center?.[1]]);
  return null;
}

export interface MapViewProps {
  center: [number, number];
  zoom?: number;
  ambulances?: AmbulanceRow[];
  signals?: SignalRow[];
  routes?: RouteRow[];
  emergencies?: EmergencyRow[];
  hospital?: { lat: number; lng: number; name: string } | null;
  follow?: [number, number] | null;
  className?: string;
}

export default function MapView({
  center,
  zoom = 14,
  ambulances = [],
  signals = [],
  routes = [],
  emergencies = [],
  hospital = null,
  follow = null,
  className = "",
}: MapViewProps) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      className={className}
      style={{ height: "100%", width: "100%" }}
      zoomControl={true}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; OpenStreetMap'
      />
      <Recenter center={follow} />

      {routes.map((r) => (
        <Fragment key={r.assignment_id}>
          {r.alt_geometry?.length > 1 && (
            <Polyline
              positions={r.alt_geometry as any}
              pathOptions={{ color: "#475569", weight: 3, dashArray: "6 8", opacity: 0.6 }}
            />
          )}
          <Polyline
            positions={r.geometry as any}
            pathOptions={{ color: "#2f6bff", weight: 5, opacity: 0.9 }}
          />
        </Fragment>
      ))}

      {emergencies.map((e) => (
        <Marker key={`e-${e.id}`} position={[e.lat, e.lng]} icon={PATIENT_ICON}>
          <Popup>
            <b>{e.public_code}</b>
            <br />
            {e.category} · {e.status}
          </Popup>
        </Marker>
      ))}

      {hospital && (
        <Marker position={[hospital.lat, hospital.lng]} icon={HOSPITAL_ICON}>
          <Popup>{hospital.name}</Popup>
        </Marker>
      )}

      {signals.map((s) => {
        const color = SIGNAL_STATE_COLORS[s.state] || "#64748b";
        const active = s.state === "PRIORITY_ACTIVE" || s.state === "PRIORITY_REQUESTED";
        return (
          <CircleMarker
            key={`s-${s.id}`}
            center={[s.lat, s.lng]}
            radius={active ? 11 : 8}
            pathOptions={{
              color: "#0a0f1e",
              weight: 2,
              fillColor: color,
              fillOpacity: 0.95,
            }}
          >
            <Popup>
              <b>{s.code}</b> — {s.name}
              <br />
              State: {s.state}
              <br />
              Density: {s.density} (simulated)
              <br />
              Light: {s.light}
              {s.manual_override && (
                <>
                  <br />
                  <b>MANUAL OVERRIDE</b>
                </>
              )}
            </Popup>
          </CircleMarker>
        );
      })}

      {ambulances.map((a) =>
        a.lat != null && a.lng != null ? (
          <Marker key={`a-${a.id}`} position={[a.lat, a.lng]} icon={AMB_ICON}>
            <Popup>
              <b>{a.code}</b>
              <br />
              {a.status} · {a.speed_kmh?.toFixed(0) ?? 0} km/h
              <br />
              GPS: {a.gps_fresh ? "fresh" : "STALE"}
            </Popup>
          </Marker>
        ) : null,
      )}
    </MapContainer>
  );
}
