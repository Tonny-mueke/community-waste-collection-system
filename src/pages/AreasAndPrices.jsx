import React from "react";
import PageShell from "../components/PageShell";
import { api, WASTE_TYPES } from "../config";

const input = "rounded-lg border bg-white p-3";

function AddForm({ title, parentLabel, parents, onAdd }) {
  const [parentId, setParentId] = React.useState("");
  const [name, setName] = React.useState("");
  async function submit(event) {
    event.preventDefault();
    if (await onAdd(name, parentId)) setName("");
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap gap-3 rounded-xl border bg-white p-5">
      <h2 className="w-full font-bold">{title}</h2>
      {parents && (
        <select required aria-label={parentLabel} value={parentId} onChange={(event) => setParentId(event.target.value)} className={input}>
          <option value="">{parentLabel}</option>
          {parents.map((parent) => <option key={parent.id} value={parent.id}>{parent.name}</option>)}
        </select>
      )}
      <input required minLength={2} aria-label={`${title} name`} value={name} onChange={(event) => setName(event.target.value)} className={input} placeholder="Name" />
      <button className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white">Add</button>
    </form>
  );
}

export default function AreasAndPrices({ onBack }) {
  const token = sessionStorage.getItem("adminToken");
  const [areas, setAreas] = React.useState({ counties: [], zones: [], estates: [] });
  const [prices, setPrices] = React.useState({});
  const [error, setError] = React.useState("");
  const [message, setMessage] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      const [areaData, priceData] = await Promise.all([api("/api/areas"), api("/api/prices")]);
      setAreas(areaData);
      setPrices(Object.fromEntries(priceData.map((row) => [row.waste_type, row.amount])));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  async function save(path, method, body) {
    setError("");
    setMessage("");
    try {
      const data = await api(path, { method, body, token });
      setMessage(data.message);
      await load();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  return (
    <PageShell title="Areas and Prices" onBack={onBack} error={error} message={message}>
      <AddForm title="Add county" onAdd={(name) => save("/api/admin/counties", "POST", { name })} />
      <AddForm title="Add zone" parentLabel="Choose county" parents={areas.counties}
        onAdd={(name, id) => save("/api/admin/zones", "POST", { name, county_id: id })} />
      <AddForm title="Add estate" parentLabel="Choose zone" parents={areas.zones}
        onAdd={(name, id) => save("/api/admin/estates", "POST", { name, zone_id: id })} />

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 font-bold">Registered areas</h2>
        {areas.counties.map((county) => (
          <div key={county.id} className="mb-3">
            <h3 className="font-semibold text-green-800">{county.name}</h3>
            <ul className="ml-4 text-sm">
              {areas.zones.filter((zone) => zone.county_id === county.id).map((zone) => (
                <li key={zone.id}>
                  <strong>{zone.name}:</strong>{" "}
                  {areas.estates.filter((estate) => estate.zone_id === zone.id).map((estate) => estate.name).join(", ") || "no estates yet"}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="font-bold">Collection prices (KES)</h2>
        <p className="mb-3 text-sm text-slate-500">Residents can pay only after a price is set.</p>
        {WASTE_TYPES.map((type) => (
          <form key={type} className="mb-3 flex flex-wrap items-center gap-3"
            onSubmit={(event) => { event.preventDefault(); save("/api/admin/prices", "PUT", { waste_type: type, amount: Number(prices[type]) }); }}>
            <label className="w-44 font-semibold" htmlFor={type}>{type}</label>
            <input id={type} required type="number" min="1" step="0.01" value={prices[type] ?? ""}
              onChange={(event) => setPrices({ ...prices, [type]: event.target.value })} className={input} />
            <button className="rounded-lg border border-green-700 px-4 py-2 font-semibold text-green-700">Save</button>
          </form>
        ))}
      </section>
    </PageShell>
  );
}
