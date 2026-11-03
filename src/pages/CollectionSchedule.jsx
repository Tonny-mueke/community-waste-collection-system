
import React from "react";
import {
  CalendarDays,
  MapPin,
  Clock,
  ArrowLeft,
  Truck,
} from "lucide-react";

function CollectionSchedule({ onBack }) {
  const [requests, setRequests] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    const fetchRequests = async () => {
      const token = sessionStorage.getItem("adminToken");

      if (!token) {
        setError("Your session has expired. Please log in again.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          "http://localhost:5000/api/admin/requests",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load schedule.");
        }

        setRequests(data.requests);
      } catch (err) {
        setError(err.message || "Unable to load collection schedule.");
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, []);

  const scheduledRequests = requests
    .filter((request) => request.status === "Scheduled")
    .sort(
      (a, b) =>
        new Date(a.collection_date) - new Date(b.collection_date)
    );

    const groupedCollections = scheduledRequests.reduce((groups, request) => {
  const date = String(request.collection_date).slice(0, 10);

  if (!groups[date]) {
    groups[date] = [];
  }

  groups[date].push(request);

  return groups;
}, {});

  return (
    <div className="min-h-screen bg-slate-50 p-5 text-slate-800 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <button
          onClick={onBack}
          className="mb-6 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </button>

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

        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Scheduled Collections</p>
            <p className="mt-2 text-3xl font-bold">
              {scheduledRequests.length}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">All Collection Requests</p>
            <p className="mt-2 text-3xl font-bold">{requests.length}</p>
          </div>
        </div>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="font-bold">Upcoming Collections</h2>
            <p className="mt-1 text-sm text-slate-500">
              Requests with Scheduled status, ordered by collection date.
            </p>
          </div>

          {loading ? (
            <p className="p-8 text-center text-slate-500">
              Loading collection schedule...
            </p>
          ) : error ? (
            <p className="p-8 text-center text-red-600">{error}</p>
          ) : scheduledRequests.length === 0 ? (
            <p className="p-8 text-center text-slate-500">
              No scheduled collections yet. Update a request's status to
              Scheduled from the dashboard.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {scheduledRequests.map((request) => (
                <article
                  key={request.id}
                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <h3 className="font-semibold">{request.name}</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {request.phone}
                    </p>
                    <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                      <MapPin size={16} />
                      {request.location}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <p className="flex items-center gap-2 text-sm font-medium">
                        <CalendarDays size={16} />
                        {String(request.collection_date).slice(0, 10)}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {request.waste_type}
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
          )}
        </section>
      </div>
    </div>
  );
}

export default CollectionSchedule;
