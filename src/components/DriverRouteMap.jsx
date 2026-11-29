
import React, { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  CircleMarker,
  Polyline,
  useMap,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

function MapBounds({ route, driver, destination }) {
  const map = useMap();

  useEffect(() => {
    if (route && route.length > 0) {
      map.fitBounds(route, { padding: [35, 35] });
    } else if (driver) {
      map.setView(driver, 15);
    } else if (destination) {
      map.setView(destination, 15);
    }
  }, [route, driver, destination, map]);

  return null;
}

function DriverRouteMap({
  destinationLatitude,
  destinationLongitude,
  destinationLabel,
}) {
  const [driverPosition, setDriverPosition] = useState(null);
  const [route, setRoute] = useState([]);
  const [distance, setDistance] = useState(null);
  const [duration, setDuration] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const destination = [
    Number(destinationLatitude),
    Number(destinationLongitude),
  ];

  const validDestination =
    destinationLatitude !== null &&
    destinationLatitude !== undefined &&
    destinationLongitude !== null &&
    destinationLongitude !== undefined &&
    destinationLatitude !== "" &&
    destinationLongitude !== "" &&
    Number.isFinite(destination[0]) &&
    Number.isFinite(destination[1]) &&
    Math.abs(destination[0]) <= 90 &&
    Math.abs(destination[1]) <= 180;

  useEffect(() => {
    let cancelled = false;

    setDriverPosition(null);
    setRoute([]);
    setDistance(null);
    setDuration(null);
    setError("");

    if (!validDestination) {
      setLoading(false);
      setError("This request does not have valid GPS coordinates.");
      return () => {
        cancelled = true;
      };
    }

    if (!navigator.geolocation) {
      setLoading(false);
      setError("Your browser does not support GPS location.");
      return () => {
        cancelled = true;
      };
    }

    setLoading(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        if (cancelled) return;

        const currentDriver = [
          position.coords.latitude,
          position.coords.longitude,
        ];

        setDriverPosition(currentDriver);

        try {
          const url =
            `https://router.project-osrm.org/route/v1/driving/` +
            `${currentDriver[1]},${currentDriver[0]};` +
            `${destination[1]},${destination[0]}` +
            `?overview=full&geometries=geojson`;

          const response = await fetch(url);

          if (!response.ok) {
            throw new Error("Could not retrieve the driving route.");
          }

          const data = await response.json();

          if (!data.routes || data.routes.length === 0) {
            throw new Error("No driving route was found.");
          }

          const selectedRoute = data.routes[0];

          const routeCoordinates =
            selectedRoute.geometry.coordinates.map(
              ([longitude, latitude]) => [latitude, longitude]
            );

          if (cancelled) return;

          setRoute(routeCoordinates);
          setDistance((selectedRoute.distance / 1000).toFixed(1));
          setDuration(Math.ceil(selectedRoute.duration / 60));
        } catch (err) {
          if (!cancelled) {
            setError(err.message || "Unable to calculate the route.");
          }
        } finally {
          if (!cancelled) {
            setLoading(false);
          }
        }
      },
      () => {
        if (!cancelled) {
          setLoading(false);
          setError(
            "Unable to access your GPS. Allow location permission and try again."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 10000,
      }
    );

    return () => {
      cancelled = true;
    };
  }, [destinationLatitude, destinationLongitude]);

  if (!validDestination) {
    return (
      <div className="rounded-xl bg-yellow-50 p-4 text-sm text-yellow-800">
        Customer GPS coordinates are not available for this request.
      </div>
    );
  }

  const googleMapsUrl = driverPosition
    ? `https://www.google.com/maps/dir/?api=1&origin=${driverPosition[0]},${driverPosition[1]}&destination=${destination[0]},${destination[1]}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${destination[0]},${destination[1]}&travelmode=driving`;

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="font-semibold text-gray-800">
            Navigate to customer
          </h3>

          <p className="text-sm text-gray-500">
            {destinationLabel || "Customer collection location"}
          </p>
        </div>

        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
        >
          Open Google Maps
        </a>
      </div>

      {loading && (
        <p className="px-4 pb-3 text-sm text-blue-600">
          Calculating your driving route...
        </p>
      )}

      {error && (
        <p className="px-4 pb-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {distance !== null && duration !== null && (
        <div className="flex gap-6 border-y border-gray-100 px-4 py-3">
          <div>
            <p className="text-xs text-gray-500">Distance</p>
            <p className="font-bold text-gray-800">{distance} km</p>
          </div>

          <div>
            <p className="text-xs text-gray-500">
              Estimated driving time
            </p>
            <p className="font-bold text-gray-800">
              {duration} minutes
            </p>
          </div>
        </div>
      )}

      <MapContainer
        center={destination}
        zoom={14}
        scrollWheelZoom={true}
        style={{ height: "300px", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Marker position={destination} />

        {driverPosition && (
          <CircleMarker
            center={driverPosition}
            radius={9}
            pathOptions={{
              color: "#2563eb",
              fillColor: "#3b82f6",
              fillOpacity: 1,
            }}
          />
        )}

        {route.length > 0 && (
          <Polyline
            positions={route}
            pathOptions={{
              color: "#16a34a",
              weight: 5,
            }}
          />
        )}

        <MapBounds
          route={route}
          driver={driverPosition}
          destination={destination}
        />
      </MapContainer>

      <p className="p-3 text-xs text-gray-500">
        Route estimates are provided by the OSRM routing service.
        Actual travel time may differ due to Mombasa traffic and road conditions.
      </p>
    </div>
  );
}

export default DriverRouteMap;
