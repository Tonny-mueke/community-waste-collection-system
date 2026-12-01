export default function PageShell({ title, onBack, error, message, children }) {
  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <button type="button" onClick={onBack} className="font-semibold text-green-700">
          ← Back
        </button>
        <h1 className="text-2xl font-bold text-green-900">{title}</h1>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">{message}</p>}
        {children}
      </div>
    </main>
  );
}
