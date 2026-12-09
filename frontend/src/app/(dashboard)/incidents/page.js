import Link from "next/link";
import IncidentCard from "@/components/incidents/IncidentCard";
import RefreshPage from "@/components/reliability/RefreshPage";
import { readProtectedApi } from "@/lib/serverApi";

const filters = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
];

export default async function IncidentsPage({ searchParams }) {
  const { status } = await searchParams;
  const selected = ["open", "resolved"].includes(status) ? status : "";
  const { incidents } = await readProtectedApi(selected ? `/incidents?status=${selected}` : "/incidents");

  return (
    <section className="grid gap-6">
      <RefreshPage />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">Incidents</h1>
          <p className="mt-2 text-slate-400">Track endpoint failures, threshold breaches, and offline servers.</p>
        </div>
        <nav aria-label="Filter incidents" className="flex gap-1 rounded-lg border border-white/10 p-1">
          {filters.map(({ value, label }) => (
            <Link key={value} href={value ? `/incidents?status=${value}` : "/incidents"}
              aria-current={selected === value ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm ${selected === value ? "bg-teal-300/15 text-teal-200" : "text-slate-300 hover:bg-white/10"}`}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="grid gap-4">
        {incidents.length ? incidents.map((incident) => <IncidentCard key={incident.id} incident={incident} />)
          : <p className="panel p-5 text-slate-300">No {selected && `${selected} `}incidents recorded.</p>}
      </div>
    </section>
  );
}
