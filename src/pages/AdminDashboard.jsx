
import React from "react";
import CollectionSchedule from "./CollectionSchedule";
import {
  Leaf,
  LayoutDashboard,
  ClipboardList,
  Truck,
  Users,
  Bell,
  Search,
  CalendarDays,
  MapPin,
  Clock,
  CheckCircle,
  Menu,
  ArrowLeft,
  LogOut,
} from "lucide-react";


function AdminDashboard({ onBack }) {
  
  const [requests, setRequests] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [searchTerm, setSearchTerm] = React.useState("");
  const [showSchedule, setShowSchedule] = React.useState(false);
    const handleLogout = () => {
    sessionStorage.removeItem("adminToken");
    sessionStorage.removeItem("adminEmail");
    onBack();
  };

  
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
          throw new Error(data.message || "Failed to load requests.");
        }

        setRequests(data.requests);
      } catch (err) {
        setError(err.message || "Unable to load collection requests.");
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, []);

  
const updateRequestStatus = async (requestId, newStatus) => {
  const token = sessionStorage.getItem("adminToken");

  if (!token) {
    setError("Your session has expired. Please log in again.");
    return;
  }

  try {
    const response = await fetch(
      `http://localhost:5000/api/admin/requests/${requestId}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Could not update status.");
    }

    setRequests((currentRequests) =>
      currentRequests.map((request) =>
        request.id === requestId
          ? { ...request, status: data.status }
          : request
      )
    );
  } catch (err) {
    setError(err.message || "Unable to update request status.");
  }
};

const updateCollectionDate = async (requestId, newDate) => {
  const token = sessionStorage.getItem("adminToken");

  if (!token) {
    setError("Your session has expired. Please log in again.");
    return;
  }

  try {
    const response = await fetch(
      `http://localhost:5000/api/admin/requests/${requestId}/date`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ collection_date: newDate }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Could not update collection date.");
    }

    setRequests((currentRequests) =>
      currentRequests.map((request) =>
        request.id === requestId
          ? { ...request, collection_date: data.collection_date }
          : request
      )
    );
  } catch (err) {
    setError(err.message || "Unable to update collection date.");
  }
};


  const filteredRequests = requests.filter((request) => {
  const search = searchTerm.toLowerCase().trim();

  return (
    request.name?.toLowerCase().includes(search) ||
    request.phone?.toLowerCase().includes(search) ||
    request.location?.toLowerCase().includes(search) ||
    request.waste_type?.toLowerCase().includes(search)
  );
});

  const totalRequests = requests.length;

  const pendingRequests = requests.filter(
    (request) => request.status?.toLowerCase() === "pending"
  ).length;

  const scheduledRequests = requests.filter(
    (request) => request.status?.toLowerCase() === "scheduled"
  ).length;

  const completedRequests = requests.filter(
    (request) => request.status?.toLowerCase() === "completed"
  ).length;

  const stats = [
    {
      title: "Total Requests",
      value: totalRequests,
      description: "All collection requests",
      Icon: ClipboardList,
      color: "bg-blue-100 text-blue-700",
    },
    {
      title: "Pending Requests",
      value: pendingRequests,
      description: "Awaiting review",
      Icon: Clock,
      color: "bg-amber-100 text-amber-700",
    },
    {
      title: "Scheduled Collections",
      value: scheduledRequests,
      description: "Ready for collection",
      Icon: CalendarDays,
      color: "bg-purple-100 text-purple-700",
    },
    {
      title: "Completed Collections",
      value: completedRequests,
      description: "Successfully collected",
      Icon: CheckCircle,
      color: "bg-green-100 text-green-700",
    },
  ];

  if (showSchedule) {
  return (
    <CollectionSchedule
      onBack={() => setShowSchedule(false)}
    />
  );
}

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col bg-green-950 text-white md:flex">
          <div className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
            <div className="rounded-xl bg-green-700 p-2">
              <Leaf size={27} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">WasteSmart</h1>
              <p className="text-xs text-green-300">Admin Portal</p>
            </div>
          </div>

          <nav className="flex-1 space-y-2 px-4 py-6">
            <div className="flex items-center gap-3 rounded-lg bg-green-800 px-4 py-3 font-semibold">
              <LayoutDashboard size={20} />
              Dashboard
            </div>

            <div className="flex items-center gap-3 rounded-lg px-4 py-3 text-green-100">
              <ClipboardList size={20} />
              Collection Requests
            </div>

           <button
  onClick={() => setShowSchedule(true)}
  className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-green-100 hover:bg-green-800"
>
  <Truck size={20} />
  Collection Schedule
</button>

            <div className="flex items-center gap-3 rounded-lg px-4 py-3 text-green-100">
              <Users size={20} />
              Residents
            </div>
          </nav>

          <button
            onClick={onBack}
            className="m-4 flex items-center gap-3 rounded-lg border border-white/20 px-4 py-3 text-sm hover:bg-green-900"
          >
            <ArrowLeft size={18} />
            Back to Home
          </button>
        </aside>

        {/* Main content */}
        <main className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-5 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={onBack}
                aria-label="Back to home"
                className="rounded-lg p-2 hover:bg-slate-100 md:hidden"
              >
                <Menu size={22} />
              </button>

                        <button
            onClick={handleLogout}
            className="m-4 mt-0 flex items-center gap-3 rounded-lg bg-red-700 px-4 py-3 text-sm text-white hover:bg-red-800"
          >
            <LogOut size={18} />
            Logout
          </button>

              <div>
                <p className="text-sm text-slate-500">
                  WasteSmart Management
                </p>
                <h2 className="text-xl font-bold sm:text-2xl">
                  Admin Dashboard
                </h2>
              </div>
            </div>

            <button
              aria-label="Notifications"
              className="relative rounded-xl border border-slate-200 p-3 hover:bg-slate-50"
            >
              <Bell size={20} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
            </button>
          </header>

          <div className="space-y-8 p-5 sm:p-8">
            {/* Welcome section */}
            <section className="rounded-2xl bg-linear-to-r from-green-950 to-green-700 p-6 text-white sm:p-8">
              <p className="text-sm font-medium text-green-200">
                ADMINISTRATION
              </p>

              <h3 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                Welcome to WasteSmart
              </h3>

              <p className="mt-3 max-w-2xl leading-7 text-green-50">
                Monitor community waste collection, review resident requests,
                and organize collection activities from one place.
              </p>
            </section>

            {/* Statistics cards */}
            <section>
              <div className="mb-5">
                <h3 className="text-lg font-bold">Collection Overview</h3>
                <p className="mt-1 text-sm text-slate-500">
                  A summary of waste collection activities.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map(({ title, value, description, Icon, color }) => (
                  <article
                    key={title}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm text-slate-500">{title}</p>
                        <p className="mt-3 text-3xl font-extrabold">{value}</p>
                      </div>

                      <div className={`rounded-xl p-3 ${color}`}>
                        <Icon size={23} />
                      </div>
                    </div>

                    <p className="mt-4 text-xs text-slate-500">
                      {description}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            {/* Recent requests section */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:p-6">
                <div>
                  <h3 className="text-lg font-bold">Recent Collection Requests</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Review requests submitted by residents.
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
                  <Search size={17} className="text-slate-400" />
                  <input
  type="search"
  placeholder="Search requests"
  aria-label="Search requests"
  value={searchTerm}
  onChange={(event) => setSearchTerm(event.target.value)}
  className="w-full min-w-0 bg-transparent text-sm outline-none sm:w-44"
/>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-175 text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Resident</th>
                      <th className="px-6 py-4 font-semibold">Location</th>
                      <th className="px-6 py-4 font-semibold">Waste Type</th>
                      <th className="px-6 py-4 font-semibold">Collection Date</th>
                      <th className="px-6 py-4 font-semibold">Status</th>
                    </tr>
                  </thead>

                  
<tbody>
  {loading ? (
    <tr>
      <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
        Loading collection requests...
      </td>
    </tr>
  ) : error ? (
    <tr>
      <td colSpan={5} className="px-6 py-12 text-center text-red-600">
        {error}
      </td>
    </tr>
  ) : filteredRequests.length === 0 ? (
    <tr>
      <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
        No collection requests found.
      </td>
    </tr>
  ) : (
   filteredRequests.map((request) => (
      <tr
        key={request.id}
        className="border-t border-slate-100 hover:bg-slate-50"
      >
        <td className="px-6 py-4">
          <p className="font-semibold text-slate-800">{request.name}</p>
          <p className="mt-1 text-xs text-slate-500">{request.phone}</p>
        </td>

        <td className="px-6 py-4">{request.location}</td>

        <td className="px-6 py-4">{request.waste_type}</td>

        <td className="px-6 py-4">
  <input
    type="date"
    value={String(request.collection_date).slice(0, 10)}
    onChange={(event) =>
      updateCollectionDate(request.id, event.target.value)
    }
    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-100"
    aria-label={`Change collection date for ${request.name}`}
  />
</td>

        
<td className="px-6 py-4">
  <select
    value={request.status}
    onChange={(event) =>
      updateRequestStatus(request.id, event.target.value)
    }
    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-100"
    aria-label={`Update status for ${request.name}`}
  >
    <option value="Pending">Pending</option>
    <option value="Scheduled">Scheduled</option>
    <option value="Completed">Completed</option>
  </select>
</td>

      </tr>
    ))
  )}
</tbody>

                </table>
              </div>
            </section>

            <p className="flex items-center gap-2 text-xs text-slate-500">
              <MapPin size={15} />
              WasteSmart · Mombasa, Kenya
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}

export default AdminDashboard;
