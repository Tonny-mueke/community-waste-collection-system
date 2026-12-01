import { API_URL } from "../config";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import ResidentUpdates from "../components/ResidentUpdates";
import PaymentPanel from "../components/PaymentPanel";
import MpesaPrompt from "../components/MpesaPrompt";
import {
  UserRound,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  Truck,
  LogOut,
  Recycle,
  Clock,
  CheckCircle,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

const REQUESTS_API = `${API_URL}/api/residents/requests`;

function ResidentDashboard({ resident, onLogout, onRequestCollection }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const token = sessionStorage.getItem("residentToken");
  const residentName =
    resident?.full_name || sessionStorage.getItem("residentName") || "Resident";
  const residentEmail =
    resident?.email || sessionStorage.getItem("residentEmail") || "";

  const fetchRequests = useCallback(async ({ quiet = false } = {}) => {
    if (!token) {
      setError("Please log in again to view your requests.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (quiet) setRefreshing(true);
    else setLoading(true);

    try {
      const response = await fetch(REQUESTS_API, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load collection requests.");
      }
      if (!Array.isArray(data)) {
        throw new Error("The server returned an unexpected requests response.");
      }

      setRequests(data);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load requests.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchRequests();
    const timer = setInterval(() => fetchRequests({ quiet: true }), 15000);
    return () => clearInterval(timer);
  }, [fetchRequests]);

  const counts = useMemo(() => ({
    total: requests.length,
    pending: requests.filter((r) => r.status === "Pending").length,
    scheduled: requests.filter((r) => r.status === "Scheduled" || r.status === "Assigned").length,
    active: requests.filter((r) => ["Accepted", "En Route", "Arrived", "Collecting", "In Progress"].includes(r.status)).length,
    completed: requests.filter((r) => r.status === "Completed").length,
  }), [requests]);

  function formatDate(value) {
    if (!value) return "Not available";
    const dateValue = typeof value === "string" ? value.slice(0, 10) : "";
    const [year, month, day] = dateValue.split("-");
    if (!year || !month || !day) return "Not available";
    return `${day}/${month}/${year}`;
  }

  function getStatusStyle(status) {
    if (status === "Completed") return "bg-green-100 text-green-800";
    if (["En Route", "Arrived", "Collecting", "In Progress"].includes(status)) {
      return "bg-blue-100 text-blue-800";
    }
    if (["Scheduled", "Assigned", "Accepted"].includes(status)) {
      return "bg-indigo-100 text-indigo-800";
    }
    if (["Rejected", "Cancelled"].includes(status)) return "bg-red-100 text-red-800";
    return "bg-yellow-100 text-yellow-800";
  }

  function getProgressText(request) {
    // The overall request status is the source of truth for resident-facing progress.
    if (request.status === "En Route") return "Your driver is on the way.";
    if (request.status === "Arrived") return "Your driver has arrived at your location.";
    if (request.status === "Collecting" || request.status === "In Progress") {
      return "Waste collection is in progress.";
    }
    if (request.status === "Completed") return "Your collection has been completed.";
    if (request.status === "Pending") return "Your request is awaiting admin approval and assignment.";
    if (request.status === "Scheduled" || request.status === "Assigned") {
      return "Your request has been approved and assigned.";
    }
    if (request.status === "Accepted") return "Your assigned driver has accepted the request.";
    return "Check this request for the latest collection information.";
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-green-800 px-5 py-4 text-white shadow">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Recycle size={32} />
            <div>
              <h1 className="text-xl font-bold">WasteSmart</h1>
              <p className="text-xs text-green-100">Resident Portal</p>
            </div>
          </div>
          <button onClick={onLogout} className="flex items-center gap-2 rounded-lg bg-white px-4 py-2 font-semibold text-green-800 hover:bg-green-100">
            <LogOut size={18} /> Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-green-700">RESIDENT DASHBOARD</p>
            <h2 className="mt-2 text-3xl font-bold text-gray-800">Welcome, {residentName}!</h2>
            <p className="mt-2 text-gray-600">Manage and track your waste collection requests.</p>
          </div>
          <button
            onClick={() => fetchRequests({ quiet: true })}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-lg border border-green-700 bg-white px-4 py-2 font-semibold text-green-700 disabled:opacity-60"
          >
            <RefreshCw size={17} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing..." : "Refresh requests"}
          </button>
        </div>

        <div className="mb-6 flex flex-wrap gap-3">
          {[
            ["overview", "Overview"],
            ["history", "My Requests"],
            ["profile", "My Profile"],
            ["payments", "Payments"],
          ].map(([tab, label]) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`rounded-lg px-5 py-3 font-semibold ${activeTab === tab ? "bg-green-700 text-white" : "bg-white text-gray-700"}`}>
              {label}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <>
            <div className="mb-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {[
                ["Total Requests", counts.total, "text-gray-800"],
                ["Pending", counts.pending, "text-yellow-600"],
                ["Scheduled", counts.scheduled, "text-indigo-600"],
                ["In Progress", counts.active, "text-blue-600"],
                ["Completed", counts.completed, "text-green-600"],
              ].map(([label, value, color]) => (
                <div key={label} className="rounded-xl bg-white p-5 shadow-sm">
                  <p className="text-sm text-gray-500">{label}</p>
                  <h3 className={`mt-2 text-3xl font-bold ${color}`}>{loading ? "..." : value}</h3>
                </div>
              ))}
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-green-100 p-3 text-green-700"><Truck size={28} /></div>
                  <div><h3 className="text-lg font-bold text-gray-800">Request Collection</h3><p className="text-sm text-gray-500">Submit a waste collection request.</p></div>
                </div>
                <button onClick={onRequestCollection} className="mt-6 w-full rounded-lg bg-green-700 py-3 font-semibold text-white hover:bg-green-800">Request Collection</button>
              </div>
              <div className="rounded-2xl bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-blue-100 p-3 text-blue-700"><CalendarDays size={28} /></div>
                  <div><h3 className="text-lg font-bold text-gray-800">Collection Services</h3><p className="text-sm text-gray-500">View the latest collection progress.</p></div>
                </div>
                <button onClick={() => setActiveTab("history")} className="mt-6 w-full rounded-lg border border-green-700 py-3 font-semibold text-green-700 hover:bg-green-50">View My Requests</button>
              </div>
            </div>
            <section className="mt-6"><ResidentUpdates /></section>
          </>
        )}

        {activeTab === "history" && (
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-bold text-gray-800">My Collection Requests</h3>
              <button onClick={() => fetchRequests({ quiet: true })} disabled={refreshing} className="flex items-center gap-2 text-sm font-semibold text-green-700 disabled:opacity-60">
                <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Refresh
              </button>
            </div>
            {loading ? <p className="text-gray-500">Loading your requests...</p> : error ? (
              <div className="rounded-lg bg-red-50 p-4 text-red-700"><AlertCircle className="mr-2 inline" size={18} />{error}</div>
            ) : requests.length === 0 ? <p className="rounded-lg bg-gray-50 p-5 text-gray-600">You have not submitted any collection requests yet.</p> : (
              <div className="space-y-4">
                {requests.map((request) => (
                  <article key={request.id} className="rounded-xl border border-gray-200 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h4 className="font-bold text-gray-800">Request #{request.id}</h4>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(request.status)}`}>{request.status || "Pending"}</span>
                    </div>
                    <p className="mt-3 text-sm font-medium text-gray-700">{getProgressText(request)}</p>
                    <div className="mt-4 grid gap-3 text-sm text-gray-600 sm:grid-cols-2">
                      <p><strong>Waste type:</strong> {request.waste_type || "Not specified"}</p>
                      <p><strong>Location:</strong> {request.location || "Not specified"}</p>
                      <p className="flex items-center gap-2"><CalendarDays size={16} /><strong>Collection date:</strong> {formatDate(request.collection_date)}</p>
                      <p className="flex items-center gap-2"><Clock size={16} /><strong>Submitted:</strong> {formatDate(request.created_at)}</p>
                      {request.driver_name && <p><strong>Driver:</strong> {request.driver_name}</p>}
                      {request.driver_phone && <p><strong>Driver contact:</strong> <a className="text-green-700 underline" href={`tel:${request.driver_phone}`}>{request.driver_phone}</a></p>}
                      {request.driver_status && <p><strong>Driver progress:</strong> {request.driver_status}</p>}
                    </div>
                    {request.status === "Completed" && <p className="mt-4 flex items-center gap-2 font-semibold text-green-700"><CheckCircle size={17} />Collection completed</p>}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "payments" && (
          <div className="space-y-5">
            <MpesaPrompt requests={requests} />
            <PaymentPanel requests={requests} />
          </div>
        )}

        {activeTab === "profile" && (
          <div className="max-w-2xl rounded-2xl bg-white p-6 shadow-sm">
            <h3 className="mb-6 text-xl font-bold text-gray-800">My Profile</h3>
            <div className="space-y-5">
              <div className="flex items-center gap-4"><UserRound className="text-green-700" /><div><p className="text-xs text-gray-500">Full Name</p><p className="font-semibold text-gray-800">{residentName}</p></div></div>
              <div className="flex items-center gap-4"><Mail className="text-green-700" /><div><p className="text-xs text-gray-500">Email Address</p><p className="font-semibold text-gray-800">{residentEmail || "Not available"}</p></div></div>
              <div className="flex items-center gap-4"><Phone className="text-green-700" /><div><p className="text-xs text-gray-500">Phone Number</p><p className="font-semibold text-gray-800">{resident?.phone || "Not available"}</p></div></div>
              <div className="flex items-center gap-4"><MapPin className="text-green-700" /><div><p className="text-xs text-gray-500">Location</p><p className="font-semibold text-gray-800">{resident?.location || "Not available"}</p></div></div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default ResidentDashboard;
