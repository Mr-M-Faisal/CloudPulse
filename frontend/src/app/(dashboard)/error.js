"use client";

export default function DashboardError({ reset }) {
  return (
    <section className="panel mx-auto my-12 max-w-md p-6">
      <h1 className="text-xl font-semibold">Dashboard unavailable</h1>
      <p className="mt-2 text-slate-300">CloudPulse could not load your data. Try again in a moment.</p>
      <button type="button" className="action action-secondary mt-4" onClick={() => reset()}>Try again</button>
    </section>
  );
}
