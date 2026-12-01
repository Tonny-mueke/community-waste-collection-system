import React from "react";
import PageShell from "../components/PageShell";
import { api } from "../config";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const input = "rounded-lg border bg-white p-3";
const kenyaToday = () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

export default function ZoneRounds({ onBack }) {
  const token = sessionStorage.getItem("adminToken");
  const [data, setData] = React.useState({ rounds: [], schedules: [] });
  const [zones, setZones] = React.useState([]);
  const [staff, setStaff] = React.useState([]);
  const [form, setForm] = React.useState({ zone_id: "", driver_id: "", picker_id: "", round_date: kenyaToday(), weekday: "1" });
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const [rounds, areas, people] = await Promise.all([
        api("/api/admin/rounds", { token }), api("/api/areas"), api("/api/admin/staff", { token }),
      ]);
      setData(rounds);
      setZones(areas.zones);
      setStaff(people.filter((person) => Number(person.is_active) === 1));
    } catch (err) {
      setError(err.message);
    }
  }, [token]);

  React.useEffect(() => { load(); }, [load]);

  async function save(path, method, body) {
    setError("");
    setMessage("");
    try {
      const result = await api(path, { method, body, token });
      setMessage(result.message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const select = (name, label, options, required = true) => (
    <select required={required} aria-label={label} value={form[name]} className={input}
      onChange={(event) => setForm({ ...form, [name]: event.target.value })}>
      <option value="">{label}</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );
  const team = (role) => staff.filter((person) => person.role === role).map((person) => [person.id, person.full_name]);
  const zoneOptions = zones.map((zone) => [zone.id, zone.name]);
  const choices = (
    <>
      {select("zone_id", "Zone", zoneOptions)}
      {select("driver_id", "Driver", team("driver"))}
      {select("picker_id", "Picker (optional)", team("picker"), false)}
    </>
  );

  return (
    <PageShell title="Zone Rounds" onBack={onBack} error={error} message={message}>
      <form className="flex flex-wrap gap-3 rounded-xl border bg-white p-5"
        onSubmit={(event) => { event.preventDefault(); save("/api/admin/rounds", "POST", form); }}>
        <h2 className="w-full font-bold">Create a round now</h2>
        {choices}
        <input required type="date" aria-label="Round date" min={kenyaToday()} value={form.round_date} className={input}
          onChange={(event) => setForm({ ...form, round_date: event.target.value })} />
        <button className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white">Create round</button>
        <p className="w-full text-sm text-slate-500">Includes up to 25 waiting requests in the zone that are due by this date.</p>
      </form>

      <form className="flex flex-wrap gap-3 rounded-xl border bg-white p-5"
        onSubmit={(event) => { event.preventDefault(); save("/api/admin/schedules", "PUT", { ...form, weekday: Number(form.weekday) }); }}>
        <h2 className="w-full font-bold">Weekly schedule</h2>
        <p className="w-full text-sm text-slate-500">Uses the zone, driver and picker chosen above or here.</p>
        {choices}
        {select("weekday", "Day", DAYS.map((day, index) => [String(index), day]))}
        <button className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white">Save schedule</button>
        <ul className="w-full space-y-2 text-sm">
          {data.schedules.map((row) => (
            <li key={row.zone_id} className="flex justify-between rounded-lg border p-3">
              <span>{row.zone_name}: every {DAYS[row.weekday]}, {row.driver_name}</span>
              <button type="button" className="font-semibold text-red-700" onClick={() => save(`/api/admin/schedules/${row.zone_id}`, "DELETE")}>Remove</button>
            </li>
          ))}
        </ul>
      </form>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 font-bold">Recent rounds</h2>
        {data.rounds.length === 0 && <p className="text-sm text-slate-500">No rounds yet.</p>}
        <ul className="space-y-2 text-sm">
          {data.rounds.map((round) => (
            <li key={round.id} className="rounded-lg border p-3">
              {String(round.round_date).slice(0, 10)} · {round.zone_name} · {round.driver_name} · {Number(round.completed || 0)} of {Number(round.stops)} completed
            </li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}
