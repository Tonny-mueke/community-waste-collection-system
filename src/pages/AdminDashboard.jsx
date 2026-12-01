import { API_URL, api } from "../config";

import React from "react";
import CollectionSchedule from "./CollectionSchedule";
import Residents from "./Residents";
import StaffManagement from "./StaffManagement";
import AdminDispatchCentre from "../components/AdminDispatchCentre";
import PaymentsManagement from "./PaymentsManagement";
import ContactMessages from "./ContactMessages";
import OperationsDashboard from "./OperationsDashboard";
import DumpingManagement from "./DumpingManagement";
import AreasAndPrices from "./AreasAndPrices";
import ZoneRounds from "./ZoneRounds";
import CountyAdmins from "./CountyAdmins";
import Notifications from "../components/Notifications";

import {
  Leaf,
  LayoutDashboard,
  ClipboardList,
  Truck,
  Users,
  Bell,
  Search,
  RefreshCw,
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
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState("");
  const [searchTerm, setSearchTerm] = React.useState("");

  const [showSchedule, setShowSchedule] = React.useState(false);
  const [showResidents, setShowResidents] = React.useState(false);
  const [showStaffManagement, setShowStaffManagement] =
    React.useState(false);
    const [showDispatchCentre, setShowDispatchCentre] = React.useState(false);
  const [showPayments, setShowPayments] = React.useState(false);
  const [showContactMessages, setShowContactMessages] = React.useState(false);

  const [extraPage, setExtraPage] = React.useState("");
  const [isNational, setIsNational] = React.useState(false);

  React.useEffect(() => {
    api("/api/admin/me", { token: sessionStorage.getItem("adminToken") })
      .then((me) => setIsNational(me.county_id === null))
      .catch(() => setIsNational(false));
  }, []);

  // --------------------------------------------------
  // LOGOUT
  // --------------------------------------------------

  const handleLogout = () => {
    sessionStorage.removeItem("adminToken");
    sessionStorage.removeItem("adminEmail");
    onBack();
  };

  // --------------------------------------------------
  // FETCH COLLECTION REQUESTS
  // --------------------------------------------------

  const fetchRequests = React.useCallback(async ({ quiet = false } = {}) => {
    const token = sessionStorage.getItem("adminToken");

    if (!token) {
      setError("Your session has expired. Please log in again.");
      setLoading(false);
      return;
    }

    try {
      if (quiet) setRefreshing(true);
      else setLoading(true);
      setError("");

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
        throw new Error(data.message || "Failed to load requests.");
      }

      setRequests(
        Array.isArray(data) ? data : data.requests || []
      );
    } catch (err) {
      setError(err.message || "Unable to load collection requests.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    fetchRequests();
    const timer = setInterval(() => fetchRequests({ quiet: true }), 10000);
    return () => clearInterval(timer);
  }, [fetchRequests]);

  // --------------------------------------------------
  // UPDATE COLLECTION DATE
  // --------------------------------------------------

  const updateCollectionDate = async (requestId, newDate) => {
    const token = sessionStorage.getItem("adminToken");

    if (!token) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    if (!newDate) {
      setError("Please select a collection date.");
      return;
    }

    try {
      setError("");

      const response = await fetch(
        `${API_URL}/api/admin/requests/${requestId}/date`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            collection_date: newDate,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not update collection date."
        );
      }

      // Use newDate because the backend returns a message,
      // not a collection_date property.
      setRequests((currentRequests) =>
        currentRequests.map((request) =>
          request.id === requestId
            ? { ...request, collection_date: newDate }
            : request
        )
      );
    } catch (err) {
      setError(err.message || "Unable to update collection date.");
    }
  };

  // --------------------------------------------------
  // SEARCH COLLECTION REQUESTS
  // --------------------------------------------------

  const filteredRequests = requests.filter((request) => {
    const search = searchTerm.toLowerCase().trim();

    return (
      request.name?.toLowerCase().includes(search) ||
      request.phone?.toLowerCase().includes(search) ||
      request.location?.toLowerCase().includes(search) ||
      request.waste_type?.toLowerCase().includes(search) ||
      request.driver_name?.toLowerCase().includes(search) ||
      request.picker_name?.toLowerCase().includes(search)
    );
  });

  // --------------------------------------------------
  // DASHBOARD STATISTICS
  // --------------------------------------------------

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

  const activeRequests = requests.filter((request) =>
    ["accepted", "en route", "arrived", "collecting", "in progress"].includes(
      String(request.status || "").toLowerCase()
    )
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
      title: "In Progress",
      value: activeRequests,
      description: "Accepted, en route or collecting",
      Icon: Truck,
      color: "bg-blue-100 text-blue-700",
    },
    {
      title: "Completed Collections",
      value: completedRequests,
      description: "Successfully collected",
      Icon: CheckCircle,
      color: "bg-green-100 text-green-700",
    },
  ];

  // --------------------------------------------------
  // NAVIGATION
  // --------------------------------------------------

  if (showSchedule) {
    return (
      <CollectionSchedule
        onBack={() => setShowSchedule(false)}
      />
    );
  }

  if (showResidents) {
    return (
      <Residents
        onBack={() => setShowResidents(false)}
      />
    );
  }

  if (showStaffManagement) {
    return (
      <StaffManagement
        onBack={() => {
          setShowStaffManagement(false);
          fetchRequests();
        }}
      />
    );
  }

  if (showDispatchCentre) {
  return (
    <AdminDispatchCentre
      onBack={() => setShowDispatchCentre(false)}
    />
  );
}

  if (extraPage) {
    const Page = {
      operations: OperationsDashboard,
      dumping: DumpingManagement,
      areas: AreasAndPrices,
      rounds: ZoneRounds,
      admins: CountyAdmins,
    }[extraPage];
    return <Page onBack={() => setExtraPage("")} />;
  }

  const extraLinks = [
    ["operations", "Operations Dashboard"],
    ["dumping", "Dumping Reports"],
    ["areas", "Areas and Prices"],
    ["rounds", "Zone Rounds"],
    ...(isNational ? [["admins", "County Admins"]] : []),
  ];

  if (showPayments) return <PaymentsManagement onBack={() => { setShowPayments(false); fetchRequests({ quiet: true }); }} />;
  if (showContactMessages) return <ContactMessages onBack={() => setShowContactMessages(false)} />;

  // --------------------------------------------------
  // MAIN DASHBOARD
  // --------------------------------------------------

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <div className="flex min-h-screen">

        {/* SIDEBAR */}

        <aside className="hidden w-64 shrink-0 flex-col bg-green-950 text-white md:flex">

          <div className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
            <div className="rounded-xl bg-green-700 p-2">
              <Leaf size={27} />
            </div>

            <div>
              <h1 className="text-xl font-extrabold">
                WasteSmart
              </h1>

              <p className="text-xs text-green-300">
                Admin Portal
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-2 px-4 py-6">

            <div className="flex items-center gap-3 rounded-lg bg-green-800 px-4 py-3 font-semibold">
              <LayoutDashboard size={20} />
              Dashboard
            </div>

            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("collection-requests")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-green-100 hover:bg-green-800"
            >
              <ClipboardList size={20} />
              Collection Requests
            </button>

            <button
              type="button"
              onClick={() => setShowSchedule(true)}
              className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-green-100 hover:bg-green-800"
            >
              <Truck size={20} />
              Collection Schedule
            </button>

            <button
              type="button"
              onClick={() => setShowResidents(true)}
              className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-green-100 hover:bg-green-800"
            >
              <Users size={20} />
              Residents
            </button>

            <button
  onClick={() => {
    setShowStaffManagement(true);
    setShowSchedule(false);
    setShowResidents(false);
  }}
  className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-white hover:bg-green-700"
>
  <Users size={20} />
  Staff Management
</button>

<button
  type="button"
  onClick={() => setShowDispatchCentre(true)}
  className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-green-100 hover:bg-green-800"
>
  <MapPin size={20} />
  Dispatch Centre
</button>

<button type="button" onClick={() => setShowPayments(true)} className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-green-100 hover:bg-green-800">
  <CheckCircle size={20} /> Payment Verification
</button>

<button type="button" onClick={() => setShowContactMessages(true)} className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-green-100 hover:bg-green-800">
  <Bell size={20} /> Contact Messages
</button>

            {extraLinks.map(([key, label]) => (
              <button key={key} type="button" onClick={() => setExtraPage(key)} className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-green-100 hover:bg-green-800">
                <MapPin size={20} /> {label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={onBack}
            className="m-4 flex items-center gap-3 rounded-lg border border-white/20 px-4 py-3 text-sm hover:bg-green-900"
          >
            <ArrowLeft size={18} />
            Back to Home
          </button>

        </aside>

        {/* MAIN CONTENT */}

        <main className="min-w-0 flex-1">
          <div className="space-y-3 px-5 pt-4 sm:px-8">
            <div className="flex flex-wrap gap-2 md:hidden">
              {[
                ["Dispatch", () => setShowDispatchCentre(true)],
                ["Staff", () => setShowStaffManagement(true)],
                ["Payments", () => setShowPayments(true)],
                ...extraLinks.map(([key, label]) => [label, () => setExtraPage(key)]),
              ].map(([label, open]) => (
                <button key={label} type="button" onClick={open} className="rounded-lg border border-green-700 px-3 py-2 text-sm font-semibold text-green-800">
                  {label}
                </button>
              ))}
            </div>
            <Notifications role="admin" />
          </div>

          {/* HEADER */}

          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-5 sm:px-8">

            <div className="flex items-center gap-3">

              <button
                type="button"
                onClick={onBack}
                aria-label="Back to home"
                className="rounded-lg p-2 hover:bg-slate-100 md:hidden"
              >
                <Menu size={22} />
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

            <div className="flex items-center gap-3">

              <button
                type="button"
                onClick={() => fetchRequests({ quiet: true })}
                aria-label="Refresh requests"
                disabled={refreshing}
                className="rounded-xl border border-slate-200 p-3 hover:bg-slate-50 disabled:opacity-60"
                title={refreshing ? "Refreshing requests" : "Refresh requests"}
              >
                <RefreshCw size={20} className={refreshing ? "animate-spin" : ""} />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-lg bg-red-700 px-3 py-2 text-sm text-white hover:bg-red-800"
              >
                <LogOut size={18} />
                <span className="hidden sm:inline">Logout</span>
              </button>

            </div>

          </header>

          {/* DASHBOARD BODY */}

          <div className="space-y-8 p-5 sm:p-8">

            {/* WELCOME SECTION */}

            <section className="rounded-2xl bg-linear-to-r from-green-950 to-green-700 p-6 text-white sm:p-8">

              <p className="text-sm font-medium text-green-200">
                ADMINISTRATION
              </p>

              <h3 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                Welcome to WasteSmart
              </h3>

              <p className="mt-3 max-w-2xl leading-7 text-green-50">
                Monitor community waste collection, review resident
                requests, manage staff assignments, and organize
                collection activities from one place.
              </p>

            </section>

            {/* STATISTICS */}

            <section>

              <div className="mb-5">
                <h3 className="text-lg font-bold">
                  Collection Overview
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  A summary of waste collection activities.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">

                {stats.map(
                  ({ title, value, description, Icon, color }) => (
                    <article
                      key={title}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >

                      <div className="flex items-start justify-between gap-3">

                        <div>
                          <p className="text-sm text-slate-500">
                            {title}
                          </p>

                          <p className="mt-3 text-3xl font-extrabold">
                            {value}
                          </p>
                        </div>

                        <div className={`rounded-xl p-3 ${color}`}>
                          <Icon size={23} />
                        </div>

                      </div>

                      <p className="mt-4 text-xs text-slate-500">
                        {description}
                      </p>

                    </article>
                  )
                )}

              </div>

            </section>

            {/* COLLECTION REQUESTS */}

            <section
              id="collection-requests"
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >

              <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:p-6">

                <div>
                  <h3 className="text-lg font-bold">
                    Collection Requests
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Review requests, collection progress and staff assignments.
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">

                  <Search size={17} className="text-slate-400" />

                  <input
                    type="search"
                    placeholder="Search requests"
                    aria-label="Search requests"
                    value={searchTerm}
                    onChange={(event) =>
                      setSearchTerm(event.target.value)
                    }
                    className="w-full min-w-0 bg-transparent text-sm outline-none sm:w-44"
                  />

                </div>

              </div>

              {/* REQUEST TABLE */}

              <div className="overflow-x-auto">

                <table className="w-full min-w-300 text-left text-sm">

                  <thead className="bg-slate-50 text-slate-500">

                    <tr>
                      <th className="px-4 py-4 font-semibold">
                        Resident
                      </th>

                      <th className="px-4 py-4 font-semibold">
                        Location
                      </th>

                      <th className="px-4 py-4 font-semibold">
                        Waste Type
                      </th>

                      <th className="px-4 py-4 font-semibold">
                        Collection Date
                      </th>

                      <th className="px-4 py-4 font-semibold">
                        Driver
                      </th>

                      <th className="px-4 py-4 font-semibold">
                        Driver Progress
                      </th>

                      <th className="px-4 py-4 font-semibold">
                        Waste Picker
                      </th>

                      <th className="px-4 py-4 font-semibold">
                        Picker Progress
                      </th>

                      <th className="px-4 py-4 font-semibold">
                        Overall Status
                      </th>
                    </tr>

                  </thead>

                  <tbody>

                    {loading ? (

                      <tr>
                        <td
                          colSpan={9}
                          className="px-6 py-12 text-center text-slate-500"
                        >
                          Loading collection requests...
                        </td>
                      </tr>

                    ) : error ? (

                      <tr>
                        <td
                          colSpan={9}
                          className="px-6 py-12 text-center text-red-600"
                        >
                          {error}
                        </td>
                      </tr>

                    ) : filteredRequests.length === 0 ? (

                      <tr>
                        <td
                          colSpan={9}
                          className="px-6 py-12 text-center text-slate-500"
                        >
                          No collection requests found.
                        </td>
                      </tr>

                    ) : (

                      filteredRequests.map((request) => (

                        <tr
                          key={request.id}
                          className="border-t border-slate-100 hover:bg-slate-50"
                        >

                          {/* RESIDENT */}

                          <td className="px-4 py-4">
                            <p className="font-semibold text-slate-800">
                              {request.name}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              {request.phone}
                            </p>
                          </td>

                          {/* LOCATION */}

                          <td className="px-4 py-4">
                            {request.location}
                          </td>

                          {/* WASTE TYPE */}

                          <td className="px-4 py-4">
                            {request.waste_type}
                          </td>

                          {/* COLLECTION DATE */}

                          <td className="px-4 py-4">

                            <input
                              type="date"
                              value={String(
                                request.collection_date || ""
                              ).slice(0, 10)}
                              onChange={(event) =>
                                updateCollectionDate(
                                  request.id,
                                  event.target.value
                                )
                              }
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-100"
                              aria-label={`Change collection date for ${request.name}`}
                            />

                          </td>

                          {/* ASSIGNED DRIVER */}

                          <td className="px-4 py-4">
                            <span className="font-medium">
                              {request.driver_name || "Unassigned"}
                            </span>
                          </td>

                          {/* DRIVER PROGRESS */}

                          <td className="px-4 py-4">
                            {request.driver_status || "Unassigned"}
                          </td>

                          {/* ASSIGNED WASTE PICKER */}

                          <td className="px-4 py-4">
                            <span className="font-medium">
                              {request.picker_name || "Unassigned"}
                            </span>
                          </td>

                          {/* PICKER PROGRESS */}

                          <td className="px-4 py-4">
                            {request.picker_status || "Unassigned"}
                          </td>

                          {/* OVERALL REQUEST STATUS */}

                          <td className="px-4 py-4">

                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                                request.status === "Completed"
                                  ? "bg-green-100 text-green-800"
                                  : ["En Route", "Arrived", "Collecting"].includes(request.status)
                                  ? "bg-blue-100 text-blue-800"
                                  : ["Scheduled", "Assigned", "Accepted"].includes(request.status)
                                  ? "bg-indigo-100 text-indigo-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                              title="Automatically updated from dispatch progress"
                            >
                              {request.status || "Pending"}
                            </span>

                          </td>

                        </tr>

                      ))

                    )}

                  </tbody>

                </table>

              </div>

            </section>

            {/* FOOTER */}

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
