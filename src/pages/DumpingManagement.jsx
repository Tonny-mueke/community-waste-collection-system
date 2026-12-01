import React from "react";
import PageShell from "../components/PageShell";
import { api } from "../config";

const STATUSES = ["Reported", "In Progress", "Cleared", "Rejected"];

export default function DumpingManagement({ onBack }) {
  const token = sessionStorage.getItem("adminToken");
  const [reports, setReports] = React.useState([]);
  const [photos, setPhotos] = React.useState({});
  const [filter, setFilter] = React.useState("");
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      setReports(await api("/api/admin/dumping-reports", { token }));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [token]);

  React.useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load]);

  async function update(id, status) {
    try {
      await api(`/api/admin/dumping-reports/${id}`, { method: "PATCH", token, body: { status } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function showPhoto(id) {
    try {
      const data = await api(`/api/admin/dumping-reports/${id}/photo`, { token });
      setPhotos((current) => ({ ...current, [id]: data.photo }));
    } catch (err) {
      setError(err.message);
    }
  }

  const visible = reports.filter((report) => !filter || report.status === filter);

  return (
    <PageShell title="Illegal Dumping Reports" onBack={onBack} error={error}>
      <select aria-label="Filter by status" value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-lg border bg-white p-2">
        <option value="">All statuses</option>
        {STATUSES.map((status) => <option key={status}>{status}</option>)}
      </select>
      {visible.length === 0 && <p className="rounded-xl border bg-white p-5 text-slate-500">No reports to show.</p>}
      {visible.map((report) => (
        <article key={report.id} className="rounded-xl border bg-white p-5">
          <div className="flex flex-wrap justify-between gap-3">
            <div>
              <h2 className="font-bold">#{report.id} {report.location}</h2>
              <p className="text-sm text-slate-500">
                {report.zone_name || "No zone"} · {new Date(report.created_at).toLocaleString()} · Code {report.tracking_code}
              </p>
            </div>
            <select aria-label={`Status of report ${report.id}`} value={report.status} onChange={(event) => update(report.id, event.target.value)} className="rounded-lg border p-2">
              {STATUSES.map((status) => <option key={status}>{status}</option>)}
            </select>
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm">{report.description}</p>
          <p className="mt-2 text-sm text-slate-600">
            {report.reporter_name || "Anonymous"}{report.reporter_phone ? ` · ${report.reporter_phone}` : ""}
          </p>
          <div className="mt-2 flex gap-4 text-sm font-semibold text-green-700">
            {report.latitude !== null && (
              <a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=18/${report.latitude}/${report.longitude}`}>Open map</a>
            )}
            {Boolean(report.has_photo) && !photos[report.id] && <button type="button" onClick={() => showPhoto(report.id)}>Show photo</button>}
          </div>
          {photos[report.id] && <img src={photos[report.id]} alt={`Report ${report.id}`} className="mt-3 max-h-80 rounded-lg" />}
        </article>
      ))}
    </PageShell>
  );
}
