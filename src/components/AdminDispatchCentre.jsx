import { API_URL, api } from "../config";

import React from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
} from "react-leaflet";
import {
  RefreshCw,
  MapPin,
  Truck,
  Users,
  Navigation,
} from "lucide-react";
import "leaflet/dist/leaflet.css";

const API = `${API_URL}/api/dispatch`;

function isLocationFresh(updatedAt) {
  if (!updatedAt) return false;

  const lastUpdate = new Date(updatedAt).getTime();

  if (Number.isNaN(lastUpdate)) return false;

  const ageInMilliseconds = Date.now() - lastUpdate;

  return ageInMilliseconds >= 0 && ageInMilliseconds <= 2 * 60 * 1000;
}

function getLocationAge(updatedAt) {
  if (!updatedAt) return "No GPS update";

  const lastUpdate = new Date(updatedAt).getTime();

  if (Number.isNaN(lastUpdate)) return "Unknown update time";

  const minutes = Math.floor((Date.now() - lastUpdate) / 60000);

  if (minutes < 0) return "Update time is in the future";
  if (minutes < 1) return "Updated just now";
  if (minutes === 1) return "Updated 1 minute ago";

  return `Updated ${minutes} minutes ago`;
}

function AdminDispatchCentre({ onBack }) {
  const [data, setData] = React.useState({
    requests: [],
    drivers: [],
    pickers: [],
  });

  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState("");
  const [assignments, setAssignments] = React.useState({});

  const token = sessionStorage.getItem("adminToken");

  const fetchOverview = React.useCallback(async ({ quiet = false } = {}) => {
    if (!token) {
      setError("Your admin session has expired. Please log in again.");
      setLoading(false);
      return;
    }

    try {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      const response = await fetch(`${API}/admin/overview`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Could not load dispatch centre."
        );
      }

      setData({
        requests: Array.isArray(result.requests) ? result.requests : [],
        drivers: Array.isArray(result.drivers) ? result.drivers : [],
        pickers: Array.isArray(result.pickers) ? result.pickers : [],
      });

      setError("");
    } catch (err) {
      setError(err.message || "Unable to load dispatch centre.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  React.useEffect(() => {
    fetchOverview();

    const timer = setInterval(() => fetchOverview({ quiet: true }), 10000);

    return () => clearInterval(timer);
  }, [fetchOverview]);

  const [zoneNames, setZoneNames] = React.useState({});

  React.useEffect(() => {
    api("/api/areas")
      .then((areas) =>
        setZoneNames(Object.fromEntries(areas.zones.map((zone) => [zone.id, zone.name])))
      )
      .catch(() => setZoneNames({}));
  }, []);

  async function changeRequest(request, action) {
    const question =
      action === "cancel"
        ? `Cancel request #${request.id}? This cannot be undone.`
        : `Remove the team from request #${request.id}?`;
    if (!window.confirm(question)) return;

    try {
      const result = await api(`/api/dispatch/admin/requests/${request.id}/${action}`, {
        method: "PATCH",
        token,
      });
      setAssignments((previous) => {
        const updated = { ...previous };
        delete updated[request.id];
        return updated;
      });
      alert(result.message);
      await fetchOverview({ quiet: true });
    } catch (err) {
      alert(err.message);
    }
  }

  function updateSelection(requestId, field, value) {
    setAssignments((previous) => ({
      ...previous,
      [requestId]: {
        ...previous[requestId],
        [field]: value,
      },
    }));
  }

  async function assignRequest(request) {
    const selected = assignments[request.id] || {};

    const driverId =
      selected.driver_id !== undefined
        ? selected.driver_id
        : request.driver_id;

    const pickerId =
      selected.picker_id !== undefined
        ? selected.picker_id
        : request.picker_id;

    if (!driverId) {
      alert("Select a driver first.");
      return;
    }

    try {
      const response = await fetch(
        `${API}/admin/requests/${request.id}/assign`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            driver_id: Number(driverId),
            picker_id: pickerId ? Number(pickerId) : null,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Assignment failed.");
      }

      alert(result.message || "Team assigned successfully.");

      setAssignments((previous) => {
        const updated = { ...previous };
        delete updated[request.id];
        return updated;
      });

      await fetchOverview();
    } catch (err) {
      alert(err.message || "Assignment failed.");
    }
  }

  const mappedRequests = data.requests.filter((request) => {
    const latitude = Number(request.latitude);
    const longitude = Number(request.longitude);

    return (
      request.latitude !== null &&
      request.latitude !== undefined &&
      request.longitude !== null &&
      request.longitude !== undefined &&
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    );
  });

  const mappedDrivers = data.drivers.filter((driver) => {
    const latitude = Number(driver.latitude);
    const longitude = Number(driver.longitude);

    return (
      Number(driver.is_on_duty) === 1 &&
      driver.latitude !== null &&
      driver.latitude !== undefined &&
      driver.longitude !== null &&
      driver.longitude !== undefined &&
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    );
  });

  if (loading) {
    return <div className="p-8">Loading dispatch centre...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-5">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-green-900">
              Admin Dispatch Centre
            </h1>
            <p className="text-sm text-slate-500">
              Manage collection requests, drivers and routes.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fetchOverview({ quiet: true })}
              disabled={refreshing}
              className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 disabled:opacity-60"
            >
              <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>

            <button
              onClick={onBack}
              className="rounded-lg bg-green-700 px-4 py-2 text-white"
            >
              Back
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border bg-white p-4">
            <MapPin className="mb-2 text-green-700" />
            <p className="text-2xl font-bold">{data.requests.length}</p>
            <p className="text-sm text-slate-500">Total requests</p>
          </div>

          <div className="rounded-xl border bg-white p-4">
            <Truck className="mb-2 text-blue-700" />
            <p className="text-2xl font-bold">
              {data.drivers.filter((driver) => driver.is_available).length}
            </p>
            <p className="text-sm text-slate-500">Available drivers</p>
          </div>

          <div className="rounded-xl border bg-white p-4">
            <Users className="mb-2 text-purple-700" />
            <p className="text-2xl font-bold">
              {data.pickers.filter((picker) => picker.is_available).length}
            </p>
            <p className="text-sm text-slate-500">
              Available waste pickers
            </p>
          </div>
        </div>

        <section className="overflow-hidden rounded-xl border bg-white">
          <div className="border-b p-4">
            <h2 className="font-bold">Mombasa Collection Map</h2>
            <p className="text-sm text-slate-500">
              Green pins show customer collection requests. Blue pins show
              the latest GPS positions of drivers currently on duty.
              Positions refresh automatically every 10 seconds.
            </p>
          </div>

          <MapContainer
            center={[-4.0435, 39.6682]}
            zoom={12}
            scrollWheelZoom
            style={{ height: "480px", width: "100%" }}
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* CUSTOMER REQUEST MARKERS */}
            {mappedRequests.map((request) => (
              <CircleMarker
                key={`request-${request.id}`}
                center={[
                  Number(request.latitude),
                  Number(request.longitude),
                ]}
                radius={9}
                pathOptions={{
                  color: "#ffffff",
                  weight: 2,
                  fillColor: "#15803d",
                  fillOpacity: 1,
                }}
              >
                <Popup>
                  <div className="min-w-45 space-y-1">
                    <strong>Request #{request.id}</strong>

                    <p>
                      <strong>Customer: </strong>
                      {request.name}
                    </p>

                    <p>
                      <strong>Phone: </strong>
                      {request.phone || "Not available"}
                    </p>

                    <p>
                      <strong>Location: </strong>
                      {request.location || "Not provided"}
                    </p>

                    <p>
                      <strong>Waste type: </strong>
                      {request.waste_type}
                    </p>

                    <p>
                      <strong>Collection date: </strong>
                      {request.collection_date}
                    </p>

                    <p>
                      <strong>Status: </strong>
                      {request.status}
                    </p>

                    <p>
                      <strong>Coordinates: </strong>
                      {Number(request.latitude).toFixed(6)},{" "}
                      {Number(request.longitude).toFixed(6)}
                    </p>

                    {request.landmark && (
                      <p>
                        <strong>Landmark: </strong>
                        {request.landmark}
                      </p>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            ))}

            {/* DRIVER GPS MARKERS */}
            {mappedDrivers.map((driver) => (
              <CircleMarker
                key={`driver-${driver.id}`}
                center={[
                  Number(driver.latitude),
                  Number(driver.longitude),
                ]}
                radius={8}
                pathOptions={{
                  color: "#ffffff",
                  weight: 2,
                  fillColor: isLocationFresh(driver.updated_at)
                    ? "#2563eb"
                    : "#dc2626",
                  fillOpacity: 1,
                }}
              >
                <Popup>
                  <div className="min-w-45 space-y-1">
                    <strong>{driver.full_name}</strong>

                    <p className="text-sm font-semibold text-blue-700">
                      Driver · On duty
                    </p>

                    <p>
                      <strong>GPS status: </strong>

                      {isLocationFresh(driver.updated_at) ? (
                        <span className="text-green-700">
                          Recent position
                        </span>
                      ) : (
                        <span className="text-red-600">
                          Old position — check driver connection
                        </span>
                      )}
                    </p>

                    <p>{getLocationAge(driver.updated_at)}</p>

                    <p>
                      <strong>Latitude: </strong>
                      {Number(driver.latitude).toFixed(6)}
                    </p>

                    <p>
                      <strong>Longitude: </strong>
                      {Number(driver.longitude).toFixed(6)}
                    </p>

                    <p className="text-xs text-gray-500">
                      Last GPS update:{" "}
                      {driver.updated_at
                        ? new Date(driver.updated_at).toLocaleString()
                        : "Not available"}
                    </p>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>

          <div className="flex flex-wrap gap-5 p-4 text-sm">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-green-700" />
              Customer requests
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-blue-600" />
              Drivers with recent GPS
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-red-600" />
              Drivers with old GPS
            </span>
          </div>
        </section>

        <section className="rounded-xl border bg-white p-4">
          <h2 className="mb-4 text-lg font-bold">
            Assign Collection Requests
          </h2>

          <div className="space-y-4">
            {data.requests
              .filter(
                (request) =>
                  !["Completed", "Cancelled"].includes(request.status)
              )
              .map((request) => {
                const selected = assignments[request.id] || {};

                const address = [
                  request.estate,
                  request.building_name,
                  request.house_number,
                  request.landmark,
                ]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <article
                    key={request.id}
                    className="rounded-lg border p-4"
                  >
                    <div className="flex flex-wrap justify-between gap-3">
                      <div>
                        <h3 className="font-bold">
                          Request #{request.id} — {request.name}
                        </h3>

                        <p className="text-sm text-slate-600">
                          {request.location}
                        </p>

                        {address && (
                          <p className="text-sm text-slate-500">
                            {address}
                          </p>
                        )}

                        <p className="mt-1 text-sm">
                          {request.waste_type} · {request.collection_date}
                        </p>

                        <p className="text-sm text-slate-600">
                          Zone: {zoneNames[request.zone_id] || "Not set"}
                        </p>

                        <p className="text-sm font-semibold text-green-700">
                          {request.status}
                        </p>
                      </div>

                      {request.latitude !== null &&
                        request.latitude !== undefined &&
                        request.longitude !== null &&
                        request.longitude !== undefined && (
                          <a
                            target="_blank"
                            rel="noreferrer"
                            href={`https://www.google.com/maps?q=${request.latitude},${request.longitude}`}
                            className="flex h-fit items-center gap-2 rounded-lg border px-3 py-2 text-sm"
                          >
                            <Navigation size={16} />
                            Open map
                          </a>
                        )}
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-semibold">
                        Driver

                        <select
                          value={
                            selected.driver_id !== undefined
                              ? selected.driver_id
                              : request.driver_id ?? ""
                          }
                          onChange={(event) =>
                            updateSelection(
                              request.id,
                              "driver_id",
                              event.target.value
                            )
                          }
                          className="mt-1 w-full rounded-lg border p-3"
                        >
                          <option value="">Select available driver</option>

                          {data.drivers.map((driver) => (
                            <option
                              key={driver.id}
                              value={driver.id}
                              disabled={
                                !driver.is_available &&
                                Number(request.driver_id) !== Number(driver.id)
                              }
                            >
                              {driver.full_name}{driver.zone_id ? ` (${zoneNames[driver.zone_id] || "zone"})` : ""} —{" "}
                              {driver.is_available
                                ? "Available"
                                : Number(request.driver_id) === Number(driver.id)
                                ? "Current assignment (not available for new jobs)"
                                : "Busy / Off duty"}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="text-sm font-semibold">
                        Waste picker

                        <select
                          value={
                            selected.picker_id !== undefined
                              ? selected.picker_id
                              : request.picker_id ?? ""
                          }
                          onChange={(event) =>
                            updateSelection(
                              request.id,
                              "picker_id",
                              event.target.value
                            )
                          }
                          className="mt-1 w-full rounded-lg border p-3"
                        >
                          <option value="">No picker selected</option>

                          {data.pickers.map((picker) => (
                            <option
                              key={picker.id}
                              value={picker.id}
                              disabled={
                                !picker.is_available &&
                                Number(request.picker_id) !== Number(picker.id)
                              }
                            >
                              {picker.full_name}{picker.zone_id ? ` (${zoneNames[picker.zone_id] || "zone"})` : ""} —{" "}
                              {picker.is_available
                                ? "Available"
                                : Number(request.picker_id) === Number(picker.id)
                                ? "Current assignment (not available for new jobs)"
                                : "Busy"}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <button
                      onClick={() => assignRequest(request)}
                      className="mt-3 rounded-lg bg-green-700 px-5 py-2 font-semibold text-white hover:bg-green-800"
                    >
                      {request.driver_id ? "Reassign Team" : "Approve & Assign Team"}
                    </button>

                    {request.driver_id && (
                      <button
                        type="button"
                        onClick={() => changeRequest(request, "unassign")}
                        className="ml-2 mt-3 rounded-lg border border-slate-400 px-4 py-2 font-semibold"
                      >
                        Remove Team
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => changeRequest(request, "cancel")}
                      className="ml-2 mt-3 rounded-lg border border-red-700 px-4 py-2 font-semibold text-red-700"
                    >
                      Cancel Request
                    </button>
                  </article>
                );
              })}

            {data.requests.length === 0 && (
              <p className="text-slate-500">
                No collection requests yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default AdminDispatchCentre;
