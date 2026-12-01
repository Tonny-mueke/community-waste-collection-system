import React from "react";
import PageShell from "../components/PageShell";
import { api } from "../config";

const input = "rounded-lg border bg-white p-3";
const EMPTY = { email: "", password: "", county_id: "" };

export default function CountyAdmins({ onBack }) {
  const token = sessionStorage.getItem("adminToken");
  const [admins, setAdmins] = React.useState([]);
  const [counties, setCounties] = React.useState([]);
  const [form, setForm] = React.useState(EMPTY);
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const [list, areas] = await Promise.all([api("/api/admin/admins", { token }), api("/api/areas")]);
      setAdmins(list);
      setCounties(areas.counties);
    } catch (err) {
      setError(err.message);
    }
  }, [token]);

  React.useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const result = await api("/api/admin/admins", { method: "POST", token, body: form });
      setMessage(result.message);
      setForm(EMPTY);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  return (
    <PageShell title="County Administrators" onBack={onBack} error={error} message={message}>
      <form onSubmit={submit} className="flex flex-wrap gap-3 rounded-xl border bg-white p-5">
        <input required type="email" name="email" aria-label="Administrator email" placeholder="Email" value={form.email} onChange={change} className={input} />
        <input required type="password" name="password" aria-label="Administrator password" minLength={12} placeholder="Password (12+ characters)" value={form.password} onChange={change} className={input} />
        <select required name="county_id" aria-label="County" value={form.county_id} onChange={change} className={input}>
          <option value="">County</option>
          {counties.map((county) => <option key={county.id} value={county.id}>{county.name}</option>)}
        </select>
        <button className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white">Create administrator</button>
      </form>
      <ul className="space-y-2">
        {admins.map((admin) => (
          <li key={admin.id} className="rounded-lg border bg-white p-3 text-sm">
            <strong>{admin.email}</strong> · {admin.county_name || "National (all counties)"}
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
