import React from "react";
import { api } from "../config";

// Shown only when the server has M-Pesa settings.
export default function MpesaPrompt({ requests = [] }) {
  const token = sessionStorage.getItem("residentToken");
  const [available, setAvailable] = React.useState(false);
  const [requestId, setRequestId] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [pending, setPending] = React.useState([]);
  const [message, setMessage] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    const list = await api("/api/payments", { token });
    setPending(list.filter((payment) => payment.status === "Pending"));
  }, [token]);

  React.useEffect(() => {
    api("/api/integrations")
      .then((services) => { setAvailable(services.mpesa); if (services.mpesa) return load(); return null; })
      .catch(() => {});
  }, [load]);

  if (!available) return null;

  async function run(path, body) {
    setBusy(true);
    setMessage("");
    try {
      setMessage((await api(path, { method: "POST", token, body })).message);
      await load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  const input = "rounded-lg border bg-white p-3";
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="mb-3 text-xl font-bold">Pay with an M-Pesa prompt</h2>
      <form className="flex flex-wrap gap-3"
        onSubmit={(event) => { event.preventDefault(); run("/api/payments/mpesa", { request_id: Number(requestId), phone }); }}>
        <select required aria-label="Request to pay" value={requestId} onChange={(event) => setRequestId(event.target.value)} className={input}>
          <option value="">Choose request</option>
          {requests.filter((r) => r.status !== "Cancelled").map((r) => <option key={r.id} value={r.id}>Request #{r.id}</option>)}
        </select>
        <input required aria-label="M-Pesa phone number" placeholder="07XXXXXXXX" value={phone} onChange={(event) => setPhone(event.target.value)} className={input} />
        <button disabled={busy} className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white disabled:opacity-50">Send prompt</button>
      </form>
      {pending.map((payment) => (
        <button key={payment.id} type="button" disabled={busy} onClick={() => run(`/api/payments/${payment.id}/check`)} className="mr-3 mt-3 text-sm font-semibold text-green-700">
          Check payment for request #{payment.request_id}
        </button>
      ))}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </section>
  );
}
