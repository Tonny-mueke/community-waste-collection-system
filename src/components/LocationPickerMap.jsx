
import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  useMap,
  useMapEvents,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

// Default map centre: Mombasa, Kenya
const MOMBASA_CENTER = [-4.0435, 39.6682];

// Re-centres the map when the customer selects a new GPS position.
function MapRecenter({ position }) {
  const map = useMap();

  useEffect(() => {
    if (position) {
      map.setView(position, 16);
    }
  }, [position, map]);

  return null;
}

// Detects clicks on the map.
function MapClickHandler({ onPositionChange }) {
  useMapEvents({
    click(event) {
      onPositionChange([
        event.latlng.lat,
        event.latlng.lng,
      ]);
    },
  });

  return null;
}

function LocationPickerMap({
  position,
  onPositionChange,
}) {
  const initialCenter = position || MOMBASA_CENTER;

  return (
    <div className="overflow-hidden rounded-xl border border-gray-300">
      <MapContainer
        center={initialCenter}
        zoom={position ? 16 : 12}
        scrollWheelZoom={true}
        style={{
          height: "350px",
          width: "100%",
        }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler
          onPositionChange={onPositionChange}
        />

        <MapRecenter position={position} />

        {position && (
          <CircleMarker
            center={position}
            radius={10}
            pathOptions={{
              color: "#ffffff",
              weight: 3,
              fillColor: "#15803d",
              fillOpacity: 1,
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}

export default LocationPickerMap;
