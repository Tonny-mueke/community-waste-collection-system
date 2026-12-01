import { API_URL, api } from "../config";
import React from "react";
import { CreditCard, RefreshCw } from "lucide-react";

const API = `${API_URL}/api/payments`;

export default function PaymentPanel({ requests = [] }) {
  const [payments, setPayments] = React.useState([]);
  const [requestId, setRequestId] = React.useState("");
  const [prices, setPrices] = React.useState({});
  React.useEffect(() => {
    api("/api/prices")
      .then((rows) => setPrices(Object.fromEntries(rows.map((row) => [row.waste_type, row.amount]))))
      .catch((err) => setError(err.message));
  }, []);
  const [method, setMethod] = React.useState("M-Pesa");
  const [reference, setReference] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");
  const token = sessionStorage.getItem("residentToken");
  const headers = React.useMemo(() => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" }), [token]);

  const load = React.useCallback(async () => {
    try {
      const response = await fetch(API, { headers }); const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load payments.");
      setPayments(Array.isArray(data) ? data : []); setError("");
    } catch (err) { setError(err.message); }
  }, [headers]);
  React.useEffect(() => { load(); const timer = setInterval(load, 20000); return () => clearInterval(timer); }, [load]);

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(API, { method: "POST", headers, body: JSON.stringify({ request_id: Number(requestId), payment_method: method, transaction_reference: reference }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || "Payment submission failed.");
      setMessage(data.message); setReference(""); await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const payableRequests = requests.filter((r) => !["Cancelled"].includes(r.status));
  const selected = payableRequests.find((r) => String(r.id) === requestId);
  const amount = selected ? Number(selected.price_kes || prices[selected.waste_type] || 0) : 0;
  return <section className="space-y-5 rounded-2xl bg-white p-6 shadow-sm">
    <div className="flex items-center gap-3"><CreditCard className="text-green-700"/><div><h2 className="text-xl font-bold">Payments</h2><p className="text-sm text-slate-500">Submit payment details for administrator verification.</p></div></div>
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">M-Pesa payments are recorded for manual verification. Use only the official Paybill/Till instructions supplied by WasteSmart. This form does not initiate an automatic STK Push or confirm payment by itself.</div>
    {message && <p className="rounded-lg bg-green-50 p-3 text-green-800">{message}</p>}{error && <p className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-semibold">Collection request<select required value={requestId} onChange={(e) => setRequestId(e.target.value)} className="mt-1 w-full rounded-lg border p-3"><option value="">Choose request</option>{payableRequests.map((r) => <option key={r.id} value={r.id}>Request #{r.id} — {r.status}</option>)}</select></label>
      <label className="text-sm font-semibold">Amount (KES)<input readOnly value={amount || ""} className="mt-1 w-full rounded-lg border bg-slate-100 p-3" placeholder={selected ? "Price not set yet" : "Choose a request"}/></label>
      <label className="text-sm font-semibold">Payment method<select value={method} onChange={(e) => setMethod(e.target.value)} className="mt-1 w-full rounded-lg border p-3"><option>M-Pesa</option><option>Cash</option></select></label>
      {method === "M-Pesa" && <label className="text-sm font-semibold">M-Pesa receipt code<input required value={reference} onChange={(e) => setReference(e.target.value.toUpperCase())} className="mt-1 w-full rounded-lg border p-3" placeholder="e.g. QAB12CDE34" maxLength={15}/></label>}
      <div className="sm:col-span-2"><button disabled={busy || !amount} className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Submitting..." : "Submit payment details"}</button></div>
    </form>
    <div><div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Payment history</h3><button type="button" onClick={load} className="flex items-center gap-2 text-sm font-semibold text-green-700"><RefreshCw size={15}/> Refresh</button></div>
      {payments.length ? <div className="space-y-2">{payments.map((p) => <article key={p.id} className="flex flex-wrap justify-between gap-3 rounded-lg border p-3 text-sm"><div><p className="font-semibold">Request #{p.request_id} · KES {Number(p.amount).toLocaleString()}</p><p className="text-slate-500">{p.payment_method}{p.transaction_reference ? ` · ${p.transaction_reference}` : ""}</p></div><span className={`h-fit rounded-full px-3 py-1 font-semibold ${p.status === "Paid" ? "bg-green-100 text-green-800" : p.status === "Rejected" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>{p.status}</span></article>)}</div> : <p className="text-sm text-slate-500">No payments submitted yet.</p>}
    </div>
  </section>;
}
