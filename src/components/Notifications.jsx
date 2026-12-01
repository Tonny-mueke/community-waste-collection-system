import React from "react";
import { api } from "../config";

// role is "admin" or "staff"
export default function Notifications({ role }) {
  const token = sessionStorage.getItem(role === "admin" ? "adminToken" : "staffToken");
  const [items, setItems] = React.useState([]);
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const data = await api(`/api/dispatch/${role}/notifications`, { token });
      setItems(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [role, token]);

  React.useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  async function markRead(id) {
    try {
      await api(`/api/dispatch/${role}/notifications/${id}/read`, { method: "PATCH", token });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const unread = items.filter((item) => !item.is_read).length;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 text-slate-800">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="font-semibold text-green-800">
        Notifications {unread > 0 && <span className="ml-1 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">{unread}</span>}
        <span className="ml-2 text-sm font-normal text-slate-500">{open ? "Hide" : "Show"}</span>
      </button>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {open && (
        <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto">
          {items.length === 0 && <li className="text-sm text-slate-500">No notifications yet.</li>}
          {items.map((item) => (
            <li key={item.id} className={`rounded-lg border p-3 text-sm ${item.is_read ? "" : "border-green-300 bg-green-50"}`}>
              <p className="font-semibold">{item.title}</p>
              <p>{item.message}</p>
              <p className="mt-1 text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</p>
              {!item.is_read && (
                <button type="button" onClick={() => markRead(item.id)} className="mt-1 text-xs font-semibold text-green-700">Mark as read</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
