import { API_URL } from "../config";

import React from "react";
import {
  CalendarDays,
  MapPin,
  ArrowLeft,
  Truck,
  Clock,
} from "lucide-react";

function CollectionSchedule({ onBack }) {
  const [requests, setRequests] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let isMounted = true;

    const fetchRequests = async () => {
      const token = sessionStorage.getItem("adminToken");

      if (!token) {
        if (isMounted) {
          setError("Your session has expired. Please log in again.");
          setLoading(false);
        }
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/api/admin/requests`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load collection schedule."
          );
        }

        const requestList = Array.isArray(data)
          ? data
          : Array.isArray(data.requests)
            ? data.requests
            : [];

        if (isMounted) {
          setRequests(requestList);
          setError("");
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.message || "Unable to load collection schedule."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchRequests();

    return () => {
      isMounted = false;
    };
  }, []);

  // Only requests with Scheduled status appear here.
  const scheduledRequests = requests
    .filter((request) => request.status === "Scheduled")
    .sort((a, b) => {
      const dateA = String(a.collection_date || "");
      const dateB = String(b.collection_date || "");

      return dateA.localeCompare(dateB);
    });

  // Organize scheduled requests by collection date.
  const groupedCollections = scheduledRequests.reduce(
    (groups, request) => {
      const date = String(request.collection_date || "Date not specified")
        .slice(0, 10);

      if (!groups[date]) {
        groups[date] = [];
      }

      groups[date].push(request);

      return groups;
    },
    {}
  );

  const formatDate = (date) => {
    if (!date || date === "Date not specified") {
      return "Date not specified";
    }

    const parts = date.split("-");

    if (parts.length !== 3) return date;

    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 p-5 text-slate-800 sm:p-8">
      <div className="mx-auto max-w-6xl">

        {/* Back button */}
        <button
          onClick={onBack}
          className="mb-6 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </button>

        {/* Page heading */}
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-3">
            <div className="rounded-xl bg-green-100 p-3 text-green-700">
              <CalendarDays size={26} />
            </div>

            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">
                Collection Schedule
              </h1>

              <p className="text-sm text-slate-500">
                View and organize scheduled waste collections.
              </p>
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              Scheduled Collections
            </p>

            <p className="mt-2 text-3xl font-bold">
              {scheduledRequests.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">
              All Collection Requests
            </p>

            <p className="mt-2 text-3xl font-bold">
              {requests.length}
            </p>
          </div>
        </div>

        {/* Collection schedule */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">

          <div className="border-b border-slate-200 p-5">
            <h2 className="font-bold">
              Upcoming Collections
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Scheduled requests organized by collection date.
            </p>
          </div>

          {loading ? (
            <p className="p-8 text-center text-slate-500">
              Loading collection schedule...
            </p>
          ) : error ? (
            <p className="p-8 text-center text-red-600">
              {error}
            </p>
          ) : scheduledRequests.length === 0 ? (
            <p className="p-8 text-center text-slate-500">
              No scheduled collections yet. Update a request's
              status to Scheduled from the dashboard.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">

              {Object.entries(groupedCollections).map(
                ([date, dateRequests]) => (
                  <div key={date}>

                    {/* Collection date heading */}
                    <div className="flex items-center justify-between bg-slate-50 px-5 py-4">
                      <h3 className="flex items-center gap-2 font-bold text-slate-800">
                        <CalendarDays
                          size={18}
                          className="text-green-700"
                        />
                        {formatDate(date)}
                      </h3>

                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                        {dateRequests.length} collection(s)
                      </span>
                    </div>

                    {/* Requests for this date */}
                    <div className="divide-y divide-slate-100">

                      {dateRequests.map((request) => (
                        <article
                          key={request.id}
                          className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                        >

                          {/* Customer details */}
                          <div className="min-w-0">
                            <h4 className="font-semibold">
                              {request.name}
                            </h4>

                            <p className="mt-1 text-sm text-slate-500">
                              {request.phone}
                            </p>

                            <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                              <MapPin size={16} />
                              {request.location || "Location not provided"}
                            </p>

                            {(request.estate ||
                              request.landmark ||
                              request.building_name) && (
                              <div className="mt-2 space-y-1 text-sm text-slate-500">
                                {request.estate && (
                                  <p>Estate: {request.estate}</p>
                                )}

                                {request.building_name && (
                                  <p>
                                    Building: {request.building_name}
                                  </p>
                                )}

                                {request.landmark && (
                                  <p>
                                    Landmark: {request.landmark}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Collection information */}
                          <div className="flex flex-wrap items-center gap-4">

                            <div>
                              <p className="flex items-center gap-2 text-sm font-medium">
                                <Clock size={16} />
                                {request.collection_date
                                  ? String(request.collection_date).slice(11, 16) || "Time not specified"
                                  : "Time not specified"}
                              </p>

                              <p className="mt-1 text-sm text-slate-500">
                                {request.waste_type || "Waste type not specified"}
                              </p>
                            </div>

                            <span className="flex items-center gap-2 rounded-full bg-purple-100 px-3 py-2 text-sm font-medium text-purple-700">
                              <Truck size={16} />
                              Scheduled
                            </span>

                          </div>
                        </article>
                      ))}

                    </div>
                  </div>
                )
              )}

            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default CollectionSchedule;
