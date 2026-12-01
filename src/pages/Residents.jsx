import { API_URL } from "../config";

import React, { useEffect, useState } from "react";
import { Users, Search, Mail, Phone, MapPin } from "lucide-react";

function Residents({ onBack }) {
  const [residents, setResidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const fetchResidents = async () => {
      const token = sessionStorage.getItem("adminToken");

      if (!token) {
        setError("Your session has expired. Please log in again.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `${API_URL}/api/admin/residents`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load residents.");
        }

        setResidents(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message || "Unable to load residents.");
      } finally {
        setLoading(false);
      }
    };

    fetchResidents();
  }, []);

  const filteredResidents = residents.filter((resident) => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return true;

    return [
      resident.full_name,
      resident.email,
      resident.phone,
      resident.location,
    ].some((value) =>
      String(value ?? "").toLowerCase().includes(search)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 p-5 sm:p-8">
      <div className="mx-auto max-w-7xl">

        <button
          onClick={onBack}
          className="mb-6 text-sm font-semibold text-green-700 hover:underline"
        >
          ← Back to Admin Dashboard
        </button>

        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Registered Residents
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              View residents registered on WasteSmart.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2">
            <Search size={18} className="text-slate-400" />

            <input
              type="search"
              placeholder="Search residents..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full bg-transparent text-sm outline-none sm:w-56"
            />
          </div>
        </div>

        <div className="mb-6 rounded-xl border bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-100 p-3 text-green-700">
              <Users size={24} />
            </div>

            <div>
              <p className="text-sm text-slate-500">
                Total Registered Residents
              </p>

              <p className="text-2xl font-bold">
                {residents.length}
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border bg-white">
          {loading ? (
            <p className="p-8 text-center text-slate-500">
              Loading residents...
            </p>
          ) : error ? (
            <p className="p-8 text-center text-red-600">
              {error}
            </p>
          ) : filteredResidents.length === 0 ? (
            <p className="p-8 text-center text-slate-500">
              No registered residents found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-175 text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-5 py-4">Full Name</th>
                    <th className="px-5 py-4">Email</th>
                    <th className="px-5 py-4">Phone</th>
                    <th className="px-5 py-4">Location</th>
                    <th className="px-5 py-4">Date Registered</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredResidents.map((resident) => (
                    <tr
                      key={resident.id}
                      className="border-t hover:bg-slate-50"
                    >
                      <td className="px-5 py-4 font-semibold">
                        {resident.full_name || "Not provided"}
                      </td>

                      <td className="px-5 py-4">
                        <span className="flex items-center gap-2">
                          <Mail size={15} />
                          {resident.email || "Not provided"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className="flex items-center gap-2">
                          <Phone size={15} />
                          {resident.phone || "Not provided"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className="flex items-center gap-2">
                          <MapPin size={15} />
                          {resident.location || "Not provided"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {resident.created_at
                          ? new Date(
                              resident.created_at
                            ).toLocaleDateString()
                          : "Not available"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Residents;
