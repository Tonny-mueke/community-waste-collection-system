import React from "react";
import PageShell from "../components/PageShell";
import { api } from "../config";

const number = (value) => Number(value || 0);
const hours = (value) => (value === null || value === undefined ? "—" : `${Number(value).toFixed(1)} h`);
const percent = (part, whole) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

function Table({ title, headings, rows }) {
  return (
    <section className="overflow-x-auto rounded-xl border bg-white p-5">
      <h2 className="mb-3 font-bold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-slate-500">No data for this period.</p> : (
        <table className="w-full text-left text-sm">
          <thead><tr>{headings.map((heading) => <th key={heading} className="p-2">{heading}</th>)}</tr></thead>
          <tbody>{rows.map((row) => <tr key={row[0]} className="border-t">{row.map((cell, index) => <td key={index} className="p-2">{cell}</td>)}</tr>)}</tbody>
        </table>
      )}
    </section>
  );
}

export default function OperationsDashboard({ onBack }) {
  const token = sessionStorage.getItem("adminToken");
  const [days, setDays] = React.useState(30);
  const [countyId, setCountyId] = React.useState("");
  const [counties, setCounties] = React.useState([]);
  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    api("/api/areas").then((areas) => setCounties(areas.counties || [])).catch((err) => setError(err.message));
  }, []);

  React.useEffect(() => {
    let current = true;
    setData(null);
    api(`/api/admin/analytics?days=${days}&county_id=${countyId}`, { token })
      .then((result) => { if (current) { setData(result); setError(""); } })
      .catch((err) => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [days, countyId, token]);

  const total = number(data?.totals.total);
  const completed = number(data?.totals.completed);
  const separated = (data?.byWasteType || [])
    .filter((row) => ["Recyclable Waste", "Organic Waste"].includes(row.waste_type))
    .reduce((sum, row) => sum + number(row.total), 0);

  return (
    <PageShell title="Operations Dashboard" onBack={onBack} error={error}>
      <div className="flex flex-wrap gap-3">
        <select aria-label="Period" value={days} onChange={(event) => setDays(Number(event.target.value))} className="rounded-lg border bg-white p-2">
          {[7, 30, 90, 365].map((value) => <option key={value} value={value}>Last {value} days</option>)}
        </select>
        <select aria-label="County" value={countyId} onChange={(event) => setCountyId(event.target.value)} className="rounded-lg border bg-white p-2">
          <option value="">All counties</option>
          {counties.map((county) => <option key={county.id} value={county.id}>{county.name}</option>)}
        </select>
      </div>
      {!data ? !error && <p>Loading figures...</p> : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ["Requests", total],
              ["Completed", `${completed} (${percent(completed, total)})`],
              ["Average completion time", hours(data.totals.avg_hours)],
              ["Recyclable or organic requests", percent(separated, total)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border bg-white p-4">
                <p className="text-2xl font-bold text-green-800">{value}</p>
                <p className="text-sm text-slate-500">{label}</p>
              </div>
            ))}
          </div>
          <Table title="Collections by zone" headings={["Zone", "Requests", "Completed", "Average time"]}
            rows={data.byZone.map((row) => [row.zone_name, number(row.total), number(row.completed), hours(row.avg_hours)])} />
          <Table title="Collections by waste type" headings={["Waste type", "Requests", "Completed"]}
            rows={data.byWasteType.map((row) => [row.waste_type, number(row.total), number(row.completed)])} />
          <Table title="Illegal dumping reports" headings={["Status", "Reports"]}
            rows={data.dumping.map((row) => [row.status, number(row.total)])} />
          <p className="text-xs text-slate-500">
            Figures count requests and reports created in this period. They do not measure waste weight. Requests without a zone are excluded when a county is selected.
          </p>
        </>
      )}
    </PageShell>
  );
}
