import { MapContainer, TileLayer, Marker, Polyline, CircleMarker, Popup, useMap } from "react-leaflet";
import { Fragment, useEffect } from "react";
import type { AmbulanceRow, SignalRow, RouteRow, EmergencyRow } from "../lib/types";
import { SIGNAL_STATE_COLORS } from "../lib/constants";
import { ambulanceIcon, patientIcon, hospitalIcon } from "./mapMarkers";

// Built once: the factories return a fresh DivIcon, and Leaflet is happy to
// share one instance across markers of the same kind.
const AMB_ICON = ambulanceIcon();
const PATIENT_ICON = patientIcon();
const HOSPITAL_ICON = hospitalIcon();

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
              pathOptions={{ color: "#0b0b0d", weight: 3, dashArray: "2 9", opacity: 0.45 }}
            />
          )}
          {/* Ink casing under a brand-blue core, so the corridor stays
              legible over any tile colour. */}
          <Polyline
            positions={r.geometry as any}
            pathOptions={{ color: "#0b0b0d", weight: 9, opacity: 1 }}
          />
          <Polyline
            positions={r.geometry as any}
            pathOptions={{ color: "#2b4cff", weight: 5, opacity: 1 }}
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
              color: "#0b0b0d",
              weight: 3,
              fillColor: color,
              fillOpacity: 1,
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
