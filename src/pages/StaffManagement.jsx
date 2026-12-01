import { API_URL, api } from "../config";

import React from "react";
import {
  ArrowLeft,
  UserPlus,
  Users,
  ClipboardList,
  RefreshCw,
} from "lucide-react";

function StaffManagement({ onBack }) {
  const [staff, setStaff] = React.useState([]);
  const [requests, setRequests] = React.useState([]);

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [role, setRole] = React.useState("driver");

  const [assignments, setAssignments] = React.useState({});

  const [loading, setLoading] = React.useState(true);
  const [creating, setCreating] = React.useState(false);
  const [savingRequest, setSavingRequest] = React.useState(null);

  const [message, setMessage] = React.useState("");
  const [error, setError] = React.useState("");

  const token = sessionStorage.getItem("adminToken");

  // LOAD STAFF MEMBERS AND COLLECTION REQUESTS
  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (!token) {
        throw new Error("Admin session not found. Please log in again.");
      }

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [staffResponse, requestsResponse] = await Promise.all([
        fetch(`${API_URL}/api/admin/staff`, { headers }),
        fetch(`${API_URL}/api/admin/requests`, { headers }),
      ]);

      const staffData = await staffResponse.json();
      const requestsData = await requestsResponse.json();

      if (!staffResponse.ok) {
        throw new Error(staffData.message || "Could not load staff.");
      }

      if (!requestsResponse.ok) {
        throw new Error(
          requestsData.message || "Could not load collection requests."
        );
      }

      const staffList = Array.isArray(staffData)
        ? staffData
        : Array.isArray(staffData.staff)
          ? staffData.staff
          : [];

      const requestList = Array.isArray(requestsData)
        ? requestsData
        : Array.isArray(requestsData.requests)
          ? requestsData.requests
          : [];

      setStaff(staffList);
      setRequests(requestList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  // CREATE A DRIVER OR WASTE PICKER ACCOUNT
  const createStaff = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!fullName.trim() || !email.trim() || !phone.trim() || !password) {
      setError("Please complete all staff registration fields.");
      return;
    }

    setCreating(true);

    try {
      const response = await fetch(
        `${API_URL}/api/admin/staff`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            role,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not create staff account.");
      }

      setMessage(data.message || "Staff account created successfully.");

      setFullName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setRole("driver");

      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  // ASSIGN A DRIVER AND/OR PICKER TO A COLLECTION REQUEST
  const assignStaff = async (request) => {
    setError("");
    setMessage("");

    const requestId = request.id;
    const selected = assignments[requestId] || {};

    // Keep existing assignments if the admin has not changed the selection.
    // An empty selection explicitly removes that assignment.
    const driverId = Object.prototype.hasOwnProperty.call(
      selected,
      "driver_id"
    )
      ? selected.driver_id
      : request.driver_id;

    const pickerId = Object.prototype.hasOwnProperty.call(
      selected,
      "picker_id"
    )
      ? selected.picker_id
      : request.picker_id;

    if (!driverId && !request.driver_id) {
      setError("Select a driver first.");
      return;
    }

    setSavingRequest(requestId);

    try {
      const response = await fetch(
        `${API_URL}/api/dispatch/admin/requests/${requestId}/${driverId ? "assign" : "unassign"}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            driver_id: driverId || null,
            picker_id: pickerId || null,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Assignment failed.");
      }

      setMessage(
        `Request #${requestId}: ${
          data.message || "Assignment saved successfully."
        }`
      );

      setAssignments((previous) => {
        const updated = { ...previous };
        delete updated[requestId];
        return updated;
      });

      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRequest(null);
    }
  };

  const [zones, setZones] = React.useState([]);

  React.useEffect(() => {
    api("/api/areas")
      .then((areas) => setZones(areas.zones || []))
      .catch((err) => setError(err.message));
  }, []);

  const updateStaff = async (memberId, field, body) => {
    setError("");
    setMessage("");
    try {
      const data = await api(`/api/admin/staff/${memberId}/${field}`, {
        method: "PATCH",
        token,
        body,
      });
      setMessage(data.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // ONLY ACTIVE STAFF MEMBERS CAN RECEIVE NEW ASSIGNMENTS
  const isActive = (member) =>
    member.is_active === true || Number(member.is_active) === 1;

  const drivers = staff.filter(
    (member) => member.role === "driver" && isActive(member)
  );

  const pickers = staff.filter(
    (member) => member.role === "picker" && isActive(member)
  );

  // FIND A STAFF MEMBER'S NAME USING THEIR DATABASE ID
  const getStaffName = (staffId) => {
    if (!staffId) return "Unassigned";

    const member = staff.find(
      (person) => String(person.id) === String(staffId)
    );

    return member ? member.full_name : `Staff ID: ${staffId}`;
  };

  return (
    <div className="min-h-screen bg-slate-100 px-5 py-8">
      <div className="mx-auto max-w-6xl">

        <button
          onClick={onBack}
          className="mb-6 flex items-center gap-2 text-green-800 hover:text-green-600"
        >
          <ArrowLeft size={18} />
          Back to Admin Dashboard
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Staff Management
            </h1>

            <p className="mt-2 text-slate-500">
              Register drivers and waste pickers and assign collection jobs.
            </p>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {message && (
          <div className="mt-5 rounded-lg bg-green-100 p-4 text-green-800">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-lg bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* REGISTER STAFF */}
        <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
            <UserPlus className="text-green-700" />
            Register Staff Member
          </h2>

          <form
            onSubmit={createStaff}
            className="grid gap-4 md:grid-cols-2"
          >
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full name"
              className="rounded-lg border p-3"
            />

            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="rounded-lg border p-3"
            />

            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone number"
              className="rounded-lg border p-3"
            />

            <input
              required
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Temporary password (minimum 8 characters)"
              className="rounded-lg border p-3"
            />

            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="rounded-lg border p-3"
            >
              <option value="driver">Driver</option>
              <option value="picker">Waste Picker</option>
            </select>

            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-green-700 p-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? "Creating Account..." : "Create Staff Account"}
            </button>
          </form>
        </section>

        {/* REGISTERED STAFF */}
        <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
            <Users className="text-green-700" />
            Registered Staff
          </h2>

          {loading ? (
            <p className="text-slate-500">Loading staff...</p>
          ) : staff.length === 0 ? (
            <p className="text-slate-500">
              No staff members registered.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Account Status</th>
                    <th className="p-3">Zone</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {staff.map((member) => (
                    <tr key={member.id} className="border-b">
                      <td className="p-3">{member.full_name}</td>
                      <td className="p-3">{member.email}</td>
                      <td className="p-3">{member.phone}</td>
                      <td className="p-3 capitalize">{member.role}</td>
                      <td className="p-3">
                        <span
                          className={
                            isActive(member)
                              ? "rounded-full bg-green-100 px-3 py-1 text-green-800"
                              : "rounded-full bg-red-100 px-3 py-1 text-red-800"
                          }
                        >
                          {isActive(member) ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Zone for ${member.full_name}`}
                          value={member.zone_id ?? ""}
                          onChange={(e) =>
                            updateStaff(member.id, "zone", {
                              zone_id: e.target.value || null,
                            })
                          }
                          className="rounded-lg border p-2"
                        >
                          <option value="">No zone</option>
                          {zones.map((zone) => (
                            <option key={zone.id} value={zone.id}>
                              {zone.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateStaff(member.id, "active", {
                              is_active: !isActive(member),
                            })
                          }
                          className="font-semibold text-green-700"
                        >
                          {isActive(member) ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ASSIGN COLLECTION JOBS */}
        <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
            <ClipboardList className="text-green-700" />
            Assign Collection Jobs
          </h2>

          {loading ? (
            <p className="text-slate-500">Loading collection requests...</p>
          ) : requests.length === 0 ? (
            <p className="text-slate-500">
              No collection requests available.
            </p>
          ) : (
            <div className="space-y-5">
              {requests.map((request) => {
                const current = assignments[request.id] || {};

                return (
                  <div
                    key={request.id}
                    className="rounded-lg border border-slate-200 p-4"
                  >
                    <div className="mb-4">
                      <h3 className="font-semibold text-slate-800">
                        Request #{request.id} — {request.name}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {request.location} · {request.waste_type} ·{" "}
                        {String(request.collection_date || "").slice(0, 10)}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        Resident phone: {request.phone || "Not available"}
                      </p>

                      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                        <p>
                          <strong>Current driver:</strong>{" "}
                          {getStaffName(request.driver_id)}
                        </p>

                        <p>
                          <strong>Driver progress:</strong>{" "}
                          {request.driver_status || "Unassigned"}
                        </p>

                        <p>
                          <strong>Current picker:</strong>{" "}
                          {getStaffName(request.picker_id)}
                        </p>

                        <p>
                          <strong>Picker progress:</strong>{" "}
                          {request.picker_status || "Unassigned"}
                        </p>

                        <p>
                          <strong>Overall status:</strong>{" "}
                          {request.status || "Pending"}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                      <select
                        value={
                          current.driver_id ?? request.driver_id ?? ""
                        }
                        onChange={(e) =>
                          setAssignments((previous) => ({
                            ...previous,
                            [request.id]: {
                              ...previous[request.id],
                              driver_id: e.target.value,
                            },
                          }))
                        }
                        className="rounded-lg border p-3"
                      >
                        <option value="">No driver assigned</option>

                        {drivers.map((driver) => (
                          <option key={driver.id} value={driver.id}>
                            {driver.full_name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={
                          current.picker_id ?? request.picker_id ?? ""
                        }
                        onChange={(e) =>
                          setAssignments((previous) => ({
                            ...previous,
                            [request.id]: {
                              ...previous[request.id],
                              picker_id: e.target.value,
                            },
                          }))
                        }
                        className="rounded-lg border p-3"
                      >
                        <option value="">No picker assigned</option>

                        {pickers.map((picker) => (
                          <option key={picker.id} value={picker.id}>
                            {picker.full_name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => assignStaff(request)}
                        disabled={savingRequest === request.id}
                        className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingRequest === request.id
                          ? "Saving..."
                          : "Save Assignment"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default StaffManagement;
