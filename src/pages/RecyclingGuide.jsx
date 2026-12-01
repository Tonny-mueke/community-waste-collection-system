import PageShell from "../components/PageShell";

const GUIDE = [
  ["Recyclable Waste", "Plastic bottles, clean paper and cardboard, metal cans, glass bottles.", "Empty and rinse containers. Keep paper dry. Wrap broken glass and label it."],
  ["Organic Waste", "Food scraps, fruit and vegetable peels, garden cuttings.", "Keep it in a covered bin, apart from plastics. Use it for compost where you can."],
  ["General Waste", "Items that cannot be recycled or composted, such as used wrappers and sanitary waste.", "Tie bags closed and keep them away from drains."],
  ["Bulky Waste", "Furniture, mattresses and large household items.", "Request a collection. Do not leave items by the roadside."],
];

export default function RecyclingGuide({ onBack }) {
  return (
    <PageShell title="Sorting and Recycling Guide" onBack={onBack}>
      <p>Separate waste at home before collection. Choose the matching waste type when you send a request.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {GUIDE.map(([type, examples, tip]) => (
          <article key={type} className="rounded-xl border bg-white p-5">
            <h2 className="font-bold text-green-800">{type}</h2>
            <p className="mt-2 text-sm">{examples}</p>
            <p className="mt-2 text-sm text-slate-600">{tip}</p>
          </article>
        ))}
      </div>
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Keep batteries, chemicals, medicines and sharp medical items out of these bags. Ask your county or a licensed handler how to dispose of them.
      </p>
    </PageShell>
  );
}
