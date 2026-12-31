import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from "react-leaflet";
import { useEffect } from "react";
import { pickerIcon } from "./mapMarkers";

const PIN = pickerIcon();

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng]);
  return null;
}

export default function LocationPicker({
  lat,
  lng,
  onPick,
  height = 220,
}: {
  lat: number;
  lng: number;
  onPick: (lat: number, lng: number) => void;
  height?: number;
}) {
  return (
    <div className="border-3 border-ink shadow-brut-sm" style={{ height }}>
      <MapContainer center={[lat, lng]} zoom={15} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap"
        />
        <ClickHandler onPick={onPick} />
        <Recenter lat={lat} lng={lng} />
        <Marker position={[lat, lng]} icon={PIN} />
      </MapContainer>
    </div>
  );
}
