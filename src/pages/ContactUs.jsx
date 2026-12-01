import { API_URL } from "../config";
import React from "react";
import { Mail, Phone, MapPin, Send, ArrowLeft } from "lucide-react";

const API = `${API_URL}/api/contact`;

export default function ContactUs({ onBack }) {
  const [form, setForm] = React.useState({ name: "", email: "", phone: "", subject: "General enquiry", message: "" });
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");

  function change(event) { setForm((old) => ({ ...old, [event.target.name]: event.target.value })); }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setNotice(""); setError("");
    try {
      const response = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not send your message.");
      setNotice(data.message || "Your message has been sent.");
      setForm({ name: "", email: "", phone: "", subject: "General enquiry", message: "" });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-slate-50 px-5 py-10">
    <div className="mx-auto max-w-3xl rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
      <button type="button" onClick={onBack} className="mb-6 flex items-center gap-2 font-semibold text-green-700"><ArrowLeft size={18}/> Back</button>
      <h1 className="text-3xl font-extrabold text-green-900">Contact WasteSmart</h1>
      <p className="mt-2 text-slate-600">Send a question, report a collection issue or ask for assistance.</p>
      <div className="my-6 grid gap-3 sm:grid-cols-3 text-sm text-slate-600">
        <p className="flex items-center gap-2"><Mail size={16}/> Message our team</p>
        <p className="flex items-center gap-2"><Phone size={16}/> Request a callback</p>
        <p className="flex items-center gap-2"><MapPin size={16}/> Mombasa, Kenya</p>
      </div>
      {notice && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-green-800">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Full name<input required name="name" value={form.name} onChange={change} className="mt-1 w-full rounded-lg border p-3 font-normal"/></label>
          <label className="text-sm font-semibold">Email<input required type="email" name="email" value={form.email} onChange={change} className="mt-1 w-full rounded-lg border p-3 font-normal"/></label>
          <label className="text-sm font-semibold">Phone (optional)<input name="phone" value={form.phone} onChange={change} className="mt-1 w-full rounded-lg border p-3 font-normal"/></label>
          <label className="text-sm font-semibold">Subject<select name="subject" value={form.subject} onChange={change} className="mt-1 w-full rounded-lg border p-3 font-normal"><option>General enquiry</option><option>Collection request</option><option>Missed collection</option><option>Payment enquiry</option><option>Technical support</option></select></label>
        </div>
        <label className="block text-sm font-semibold">Message<textarea required minLength={10} name="message" value={form.message} onChange={change} rows={5} className="mt-1 w-full rounded-lg border p-3 font-normal" placeholder="How can we help?"/></label>
        <button disabled={busy} className="flex items-center gap-2 rounded-lg bg-green-700 px-6 py-3 font-semibold text-white disabled:opacity-60"><Send size={17}/>{busy ? "Sending..." : "Send message"}</button>
      </form>
    </div>
  </main>;
}
