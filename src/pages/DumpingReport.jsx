import React from "react";
import PageShell from "../components/PageShell";
import LocationPickerMap from "../components/LocationPickerMap";
import { api } from "../config";

const EMPTY = { zone_id: "", location: "", description: "", reporter_name: "", reporter_phone: "" };
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 font-normal";

// Shrinks a photo in the browser so that it uploads quickly.
function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      let quality = 0.8;
      let result = canvas.toDataURL("image/jpeg", quality);
      while (result.length > 650000 && quality > 0.3) {
        quality -= 0.1;
        result = canvas.toDataURL("image/jpeg", quality);
      }
      resolve(result);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That photo could not be read. Choose a JPG or PNG."));
    };
    image.src = url;
  });
}

export default function DumpingReport({ onBack }) {
  const [form, setForm] = React.useState(EMPTY);
  const [zones, setZones] = React.useState([]);
  const [position, setPosition] = React.useState(null);
  const [photo, setPhoto] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [code, setCode] = React.useState("");
  const [tracked, setTracked] = React.useState(null);

  React.useEffect(() => {
    api("/api/areas").then((data) => setZones(data.zones || [])).catch((err) => setError(err.message));
  }, []);

  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  function useMyLocation() {
    if (!navigator.geolocation) return setError("Your browser does not support GPS.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setPosition([coords.latitude, coords.longitude]),
      () => setError("Location unavailable. Tap the map instead."),
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  async function choosePhoto(event) {
    const file = event.target.files?.[0];
    setPhoto(null);
    if (!file) return;
    try {
      setPhoto(await resizePhoto(file));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const formElement = event.target;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await api("/api/dumping-reports", {
        method: "POST",
        body: { ...form, latitude: position?.[0] ?? null, longitude: position?.[1] ?? null, photo },
      });
      setMessage(`${data.message} Your tracking code is ${data.trackingCode}. Keep it to check progress.`);
      setForm(EMPTY);
      setPosition(null);
      setPhoto(null);
      formElement.reset();
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function track(event) {
    event.preventDefault();
    setTracked(null);
    setError("");
    try {
      setTracked(await api(`/api/dumping-reports/track/${encodeURIComponent(code.trim())}`));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <PageShell title="Report Illegal Dumping" onBack={onBack} error={error} message={message}>
      <form onSubmit={submit} className="grid gap-4 rounded-xl border bg-white p-5">
        <label className="font-semibold">Zone
          <select name="zone_id" value={form.zone_id} onChange={change} className={input}>
            <option value="">I am not sure</option>
            {zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}</option>)}
          </select>
        </label>
        <label className="font-semibold">Where is the waste?
          <input required name="location" maxLength={255} value={form.location} onChange={change} className={input} placeholder="Street or landmark" />
        </label>
        <label className="font-semibold">What did you see?
          <textarea required minLength={10} maxLength={2000} rows={4} name="description" value={form.description} onChange={change} className={input} />
        </label>
        <div>
          <button type="button" onClick={useMyLocation} className="mb-2 rounded-lg border border-green-700 px-4 py-2 font-semibold text-green-700">Use my location</button>
          <LocationPickerMap position={position} onPositionChange={setPosition} />
        </div>
        <label className="font-semibold">Photo (optional)
          <input type="file" accept="image/*" onChange={choosePhoto} className={input} />
        </label>
        {photo && <img src={photo} alt="Selected waste" className="max-h-56 rounded-lg" />}
        <label className="font-semibold">Your name (optional)
          <input name="reporter_name" maxLength={100} value={form.reporter_name} onChange={change} className={input} />
        </label>
        <label className="font-semibold">Your phone (optional)
          <input name="reporter_phone" value={form.reporter_phone} onChange={change} className={input} placeholder="07XXXXXXXX" />
        </label>
        <button disabled={busy} className="rounded-lg bg-green-700 p-3 font-semibold text-white disabled:opacity-50">{busy ? "Sending..." : "Send report"}</button>
      </form>

      <form onSubmit={track} className="rounded-xl border bg-white p-5">
        <label className="font-semibold">Check a report
          <input required value={code} onChange={(event) => setCode(event.target.value)} className={input} placeholder="Tracking code" />
        </label>
        <button className="mt-3 rounded-lg border border-green-700 px-4 py-2 font-semibold text-green-700">Check status</button>
        {tracked && <p className="mt-3">{tracked.location}: <strong>{tracked.status}</strong></p>}
      </form>
    </PageShell>
  );
}
