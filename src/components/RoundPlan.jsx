import React from "react";
import { api } from "../config";

export default function RoundPlan({ onChange }) {
  const token = sessionStorage.getItem("staffToken");
  const role = sessionStorage.getItem("staffRole");
  const [stops, setStops] = React.useState([]);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      setStops(await api("/api/staff/round", { token }));
    } catch (err) {
      setMessage(err.message);
    }
  }, [token]);

  React.useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  if (!stops.length) return null;

  const waiting = stops.filter((stop) => stop.status === "Scheduled");
  const points = stops
    .filter((stop) => stop.latitude !== null && stop.longitude !== null)
    .slice(0, 4)
    .map((stop) => `${stop.latitude},${stop.longitude}`);
  const directions = points.length &&
    `https://www.google.com/maps/dir/?api=1&destination=${points[points.length - 1]}` +
    (points.length > 1 ? `&waypoints=${encodeURIComponent(points.slice(0, -1).join("|"))}` : "");

  async function run(task) {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await task());
    } catch (err) {
      setMessage(err.message);
    } finally {
      await load();
      onChange?.();
      setBusy(false);
    }
  }

  const acceptAll = () => run(async () => {
    for (const stop of waiting) {
      await api(`/api/dispatch/staff/jobs/${stop.id}/decision`, { method: "PATCH", token, body: { decision: "Accepted" } });
    }
    return "All stops accepted.";
  });

  const optimise = () => run(async () =>
    (await api("/api/staff/round/optimise", { method: "POST", token })).message);

  return (
    <section className="rounded-xl border bg-white p-5">
      <h2 className="font-bold">My round: {stops.length} stops left</h2>
      <ol className="my-3 list-decimal space-y-1 pl-6 text-sm">
        {stops.map((stop) => (
          <li key={stop.id}>Request #{stop.id}: {stop.location}{stop.estate ? `, ${stop.estate}` : ""} ({stop.status})</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        {role === "driver" && waiting.length > 0 && (
          <button type="button" disabled={busy} onClick={acceptAll} className="rounded-lg bg-green-700 px-4 py-2 text-white disabled:opacity-50">Accept all stops</button>
        )}
        {role === "driver" && (
          <button type="button" disabled={busy} onClick={optimise} className="rounded-lg border border-green-700 px-4 py-2 text-green-700">Reorder from my location</button>
        )}
        {directions && (
          <a href={directions} target="_blank" rel="noreferrer" className="rounded-lg border px-4 py-2">Road directions (next {points.length})</a>
        )}
      </div>
      {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    </section>
  );
}
