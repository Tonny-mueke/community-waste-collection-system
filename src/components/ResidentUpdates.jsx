import { API_URL } from "../config";
import React from "react";
import { Bell, CheckCircle, Truck, MapPin, RefreshCw } from "lucide-react";

const API = `${API_URL}/api/dispatch`;

function ResidentUpdates() {
  const [requests, setRequests] = React.useState([]);
  const [notifications, setNotifications] = React.useState([]);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [updatingId, setUpdatingId] = React.useState(null);

  const token = sessionStorage.getItem("residentToken");
  const headers = React.useMemo(() => ({
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  }), [token]);

  const loadUpdates = React.useCallback(async ({ quiet = false } = {}) => {
    if (!token) {
      setError("Please log in to view your collection updates.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (quiet) setRefreshing(true);
    else setLoading(true);

    try {
      const [requestResponse, notificationResponse] = await Promise.all([
        fetch(`${API}/resident/updates`, { headers }),
        fetch(`${API}/resident/notifications`, { headers }),
      ]);

      const [requestData, notificationData] = await Promise.all([
        requestResponse.json(),
        notificationResponse.json(),
      ]);

      if (!requestResponse.ok) {
        throw new Error(requestData.message || "Unable to load collection updates.");
      }
      if (!notificationResponse.ok) {
        throw new Error(notificationData.message || "Unable to load notifications.");
      }
      if (!Array.isArray(requestData) || !Array.isArray(notificationData)) {
        throw new Error("The server returned an unexpected updates response.");
      }

      setRequests(requestData);
      setNotifications(notificationData);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load your updates.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [headers, token]);

  React.useEffect(() => {
    loadUpdates();
    const timer = setInterval(() => loadUpdates({ quiet: true }), 15000);
    return () => clearInterval(timer);
  }, [loadUpdates]);

  async function markRead(notificationId) {
    setUpdatingId(notificationId);
    try {
      const response = await fetch(
        `${API}/resident/notifications/${notificationId}/read`,
        { method: "PATCH", headers }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Could not mark this notification as read.");
      }
      await loadUpdates({ quiet: true });
    } catch (err) {
      setError(err.message || "Notification update failed.");
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading) return <p className="p-5">Loading your updates...</p>;

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => loadUpdates({ quiet: true })}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-700 disabled:opacity-60"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh updates"}
        </button>
      </div>

      <section className="rounded-xl border bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Truck className="text-green-700" />
          <h2 className="text-xl font-bold">My Collection Requests</h2>
        </div>
        {requests.length === 0 ? (
          <p className="text-slate-500">No requests found.</p>
        ) : (
          <div className="space-y-4">
            {requests.map((request) => (
              <article key={request.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <h3 className="font-bold">Request #{request.id}</h3>
                  <span className="rounded-full bg-green-100 px-3 py-1 text-sm text-green-800">
                    {request.status || "Pending"}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  {request.waste_type} · {request.collection_date}
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm">
                  <MapPin size={16} /> {request.location}
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Assigned driver</p>
                    <p className="font-semibold">{request.driver_name || "Awaiting assignment"}</p>
                    {request.driver_phone && (
                      <a href={`tel:${request.driver_phone}`} className="text-sm text-green-700">
                        Call {request.driver_phone}
                      </a>
                    )}
                    {request.driver_status && (
                      <p className="text-sm text-slate-600">Driver: {request.driver_status}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Waste picker</p>
                    <p className="font-semibold">{request.picker_name || "Not assigned"}</p>
                    {request.picker_status && (
                      <p className="text-sm text-slate-600">Picker: {request.picker_status}</p>
                    )}
                  </div>
                </div>
                {request.status === "En Route" && (
                  <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm font-semibold text-blue-800">
                    Your driver is on the way.
                  </p>
                )}
                {request.status === "Arrived" && (
                  <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm font-semibold text-blue-800">
                    Your driver has arrived. No confirmation is required from you.
                  </p>
                )}
                {request.status === "Completed" && (
                  <p className="mt-3 flex items-center gap-2 font-semibold text-green-700">
                    <CheckCircle size={17} /> Collection completed
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Bell className="text-green-700" />
          <h2 className="text-xl font-bold">Notifications</h2>
        </div>
        {notifications.length === 0 ? (
          <p className="text-slate-500">No notifications yet.</p>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => {
              const isRead = notification.is_read === true || notification.is_read === 1 || notification.is_read === "1";
              return (
                <article
                  key={notification.id}
                  className={`rounded-lg border p-4 ${isRead ? "bg-white" : "border-green-200 bg-green-50"}`}
                >
                  <div className="flex justify-between gap-3">
                    <div>
                      <p className="font-semibold">{notification.title}</p>
                      <p className="mt-1 text-sm text-slate-600">{notification.message}</p>
                      <p className="mt-2 text-xs text-slate-500">
                        {new Date(notification.created_at).toLocaleString()}
                      </p>
                    </div>
                    {!isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(notification.id)}
                        disabled={updatingId === notification.id}
                        className="h-fit text-sm font-semibold text-green-700 disabled:opacity-60"
                      >
                        {updatingId === notification.id ? "Saving..." : "Mark read"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {error && <p className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    </div>
  );
}

export default ResidentUpdates;
