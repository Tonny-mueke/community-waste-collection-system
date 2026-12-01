import { API_URL } from "../config";

import React from "react";
import DriverRouteMap from "../components/DriverRouteMap";
import Notifications from "../components/Notifications";
import RoundPlan from "../components/RoundPlan";
import {
  MapPin,
  Phone,
  CalendarDays,
  Truck,
  Recycle,
  CheckCircle,
  Clock,
  LogOut,
  RefreshCw,
  Navigation,
  Power,
} from "lucide-react";

const API = `${API_URL}/api/dispatch`;

function StaffDashboard({ onBack }) {
  const role = sessionStorage.getItem("staffRole");
  const staffName = sessionStorage.getItem("staffName");
  const token = sessionStorage.getItem("staffToken");

  const [jobs, setJobs] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [onDuty, setOnDuty] = React.useState(false);
  const [trackingMessage, setTrackingMessage] = React.useState("");

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const fetchJobs = React.useCallback(async () => {
    try {
      const response = await fetch(`${API}/staff/jobs`, {
        headers,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to load jobs.");
      }

      setJobs(Array.isArray(result) ? result : []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  async function fetchAvailability() {
    if (role !== "driver") return;

    try {
      const response = await fetch(`${API}/staff/availability`, {
        headers,
      });

      const result = await response.json();

      if (response.ok) {
        setOnDuty(Boolean(result.is_on_duty));
      }
    } catch (err) {
      console.error("Availability error:", err);
    }
  }

  React.useEffect(() => {
    fetchJobs();
    fetchAvailability();

    const timer = setInterval(fetchJobs, 12000);

    return () => clearInterval(timer);
  }, [fetchJobs]);

  // --------------------------------------------------
  // GPS TRACKING
  // --------------------------------------------------

  
  // ============================================================
  // AUTOMATIC DRIVER GPS TRACKING
  // ============================================================

  React.useEffect(() => {
    // Only drivers who are on duty should share GPS.
    if (role !== "driver" || !onDuty) {
      return;
    }

    if (!navigator.geolocation) {
      console.error("This device does not support GPS.");
      return;
    }

    const token = sessionStorage.getItem("staffToken");

    if (!token) {
      console.error("Staff login token not found.");
      return;
    }

    // Stores the most recently received GPS position.
    let latestPosition = null;

    // Prevent overlapping location requests.
    let sendingLocation = false;

    console.log("Automatic driver GPS tracking started.");

    // Send the latest available position to the backend.
    const sendLocation = async () => {
      if (!latestPosition || sendingLocation) {
        return;
      }

      sendingLocation = true;

      try {
        const response = await fetch(
          `${API}/staff/location`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              latitude: latestPosition.latitude,
              longitude: latestPosition.longitude,
            }),
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || "GPS update failed."
          );
        }

        console.log(
          "GPS position saved:",
          latestPosition
        );
      } catch (error) {
        console.error(
          "GPS update error:",
          error.message
        );
      } finally {
        sendingLocation = false;
      }
    };

    // Read the driver's GPS position.
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        latestPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        console.log("GPS position received:", latestPosition);

        // Send the first position immediately.
        sendLocation();
      },

      (error) => {
        console.error("GPS reading error:", error.message);
      },

      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      }
    );

    // Send the latest known position every 15 seconds.
    const trackingInterval = setInterval(() => {
      sendLocation();
    }, 15000);

    // Clean up when the driver goes off duty.
    return () => {
      navigator.geolocation.clearWatch(watchId);
      clearInterval(trackingInterval);

      console.log("Automatic driver GPS tracking stopped.");
    };
  }, [onDuty, role]);


  async function changeDutyStatus() {
    try {
      let payload = { onDuty: false };

      if (!onDuty) {
        if (!navigator.geolocation) {
          throw new Error("This browser does not support GPS. Allow location access to go on duty.");
        }
        const position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            resolve,
            () => reject(new Error("Allow location access before going on duty.")),
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
          );
        });
        payload = {
          onDuty: true,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
      }

      const response = await fetch(`${API}/staff/availability`, {
        method: "PATCH",
        headers,
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not change duty status.");

      setOnDuty(Boolean(result.is_on_duty));
      setTrackingMessage(result.message || (payload.onDuty ? "You are now on duty." : "You are now off duty."));
      await fetchAvailability();
    } catch (err) {
      alert(err.message || "Unable to change duty status.");
    }
  }

  // --------------------------------------------------
  // JOB ACTIONS
  // --------------------------------------------------

  async function updateJobDecision(jobId, decision) {
    let reason = "";

    if (decision === "Rejected") {
      reason = window.prompt("Why are you rejecting this assignment?") || "";

      if (!reason.trim()) {
        alert("Please provide a reason.");
        return;
      }
    }

    try {
      const response = await fetch(
        `${API}/staff/jobs/${jobId}/decision`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({ decision, reason }),
        }
      );

      const result = await response.json();

      if (!response.ok) throw new Error(result.message);

      await fetchJobs();
      alert(result.message);
    } catch (err) {
      alert(err.message);
    }
  }

  async function updateProgress(jobId, status) {
    try {
      const response = await fetch(
        `${API}/staff/jobs/${jobId}/progress`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({ status }),
        }
      );

      const result = await response.json();

      if (!response.ok) throw new Error(result.message);

      await fetchJobs();
      alert(result.message);
    } catch (err) {
      alert(err.message);
    }
  }


  function logout() {
    sessionStorage.removeItem("staffToken");
    sessionStorage.removeItem("staffRole");
    sessionStorage.removeItem("staffName");
    onBack?.();
  }

  if (!token || !["driver", "picker"].includes(role)) {
    return (
      <div className="p-8 text-center">
        <p>Please log in to the staff portal.</p>
        <button onClick={onBack} className="mt-4 rounded-lg bg-green-700 px-4 py-2 text-white">
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-5">

        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-green-900 p-5 text-white">
          <div>
            <p className="text-sm text-green-200">WasteSmart Staff Portal</p>
            <h1 className="text-2xl font-bold">{staffName || "Staff member"}</h1>
            <p className="capitalize">{role}</p>
          </div>

          <button
            onClick={logout}
            className="flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-green-900"
          >
            <LogOut size={17} />
            Logout
          </button>
        </header>

        <Notifications role="staff" />

        <RoundPlan onChange={fetchJobs} />

        {role === "driver" && (
          <section className="rounded-xl border bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold">Driver availability</h2>
                <p className="text-sm text-slate-500">
                  Your GPS is shared with the dispatch centre while on duty.
                </p>
              </div>

              <button
                onClick={changeDutyStatus}
                className={`flex items-center gap-2 rounded-lg px-5 py-3 font-semibold text-white ${
                  onDuty ? "bg-red-700" : "bg-green-700"
                }`}
              >
                <Power size={18} />
                {onDuty ? "Go Off Duty" : "Go On Duty"}
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-600">
              {onDuty ? "On duty" : "Off duty"}
              {trackingMessage ? ` — ${trackingMessage}` : ""}
            </p>
          </section>
        )}

        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">
            {role === "driver" ? "My Assigned Jobs" : "My Collection Jobs"}
          </h2>

          <button
            onClick={fetchJobs}
            className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 p-4 text-red-700">{error}</div>
        )}

        {loading ? (
          <p>Loading your jobs...</p>
        ) : jobs.length === 0 ? (
          <div className="rounded-xl border bg-white p-8 text-center text-slate-500">
            No jobs have been assigned to you.
          </div>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <article
                key={job.id}
                className="space-y-4 rounded-xl border bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold">
                      Collection Request #{job.id}
                    </h3>
                    <p className="text-sm text-slate-500">
                      {job.waste_type} · {job.collection_date}
                    </p>
                  </div>

                  <span className="h-fit rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-800">
                    {job.status}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-sm text-slate-500">Customer</p>
                    <p className="font-semibold">{job.name}</p>
                    <a
                      href={`tel:${job.phone}`}
                      className="mt-1 flex items-center gap-2 text-green-700"
                    >
                      <Phone size={16} />
                      {job.phone}
                    </a>
                  </div>

                  <div>
                    <p className="text-sm text-slate-500">Collection point</p>
                    <p className="font-semibold">{job.location}</p>
                    <p className="text-sm text-slate-600">
                      {[job.estate, job.building_name, job.house_number]
                        .filter(Boolean).join(", ")}
                    </p>
                    {job.landmark && (
                      <p className="text-sm text-slate-600">
                        Landmark: {job.landmark}
                      </p>
                    )}
                  </div>
                </div>

                {job.directions && (
                  <div className="rounded-lg bg-slate-50 p-3 text-sm">
                    <strong>Directions:</strong> {job.directions}
                  </div>
                )}


{/* DRIVER ROUTE MAP */}
{role === "driver" && (
  <DriverRouteMap
    destinationLatitude={job.latitude}
    destinationLongitude={job.longitude}
    destinationLabel={[
      job.estate,
      job.building_name,
      job.house_number,
      job.landmark,
      job.location,
      "Mombasa",
    ]
      .filter(Boolean)
      .join(", ")}
  />
)}


               

                {role === "driver" && job.driver_status === "Assigned" && (
                  <div className="flex flex-wrap gap-3 border-t pt-4">
                    <button
                      onClick={() => updateJobDecision(job.id, "Accepted")}
                      className="rounded-lg bg-green-700 px-4 py-2 text-white"
                    >
                      Accept job
                    </button>
                    <button
                      onClick={() => updateJobDecision(job.id, "Rejected")}
                      className="rounded-lg bg-red-700 px-4 py-2 text-white"
                    >
                      Reject job
                    </button>
                  </div>
                )}

                {role === "driver" && (
                  <div className="flex flex-wrap gap-2 border-t pt-4">
                    {job.driver_status === "Accepted" && (
                      <button onClick={() => updateProgress(job.id, "En Route")} className="rounded-lg bg-blue-700 px-4 py-2 text-white">
                        Start journey
                      </button>
                    )}

                    {job.driver_status === "En Route" && (
                      <button onClick={() => updateProgress(job.id, "Arrived")} className="rounded-lg bg-blue-700 px-4 py-2 text-white">
                        Mark arrived
                      </button>
                    )}

                    {job.driver_status === "Arrived" && (
                      <button onClick={() => updateProgress(job.id, "Collecting")} className="rounded-lg bg-amber-600 px-4 py-2 text-white">
                        Start collection
                      </button>
                    )}

                    {job.driver_status === "Collecting" && (
                      <button
                        onClick={() => updateProgress(job.id, "Completed")}
                        disabled={Boolean(job.picker_id) && job.picker_status !== "Collected"}
                        className="rounded-lg bg-green-700 px-4 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Complete collection
                      </button>
                    )}
                  </div>
                )}

                {role === "picker" && job.picker_status !== "Collected" && (
                  <button
                    onClick={() => updateProgress(job.id, "Collected")}
                    className="flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-white"
                  >
                    <Recycle size={17} />
                    Confirm waste collected
                  </button>
                )}

                {role === "picker" && job.picker_status === "Collected" && (
                  <p className="flex items-center gap-2 text-sm font-semibold text-green-700">
                    <CheckCircle size={17} />
                    Waste collection confirmed
                  </p>
                )}

                {job.completed_at && (
                  <p className="text-sm text-green-700">
                    Completed: {new Date(job.completed_at).toLocaleString()}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default StaffDashboard;
