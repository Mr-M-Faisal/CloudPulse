import { ShieldCheck } from "lucide-react";
import EmptyState from "@/components/layout/EmptyState";
import Link from "next/link";
import IncidentCard from "@/components/incidents/IncidentCard";
import RefreshPage from "@/components/reliability/RefreshPage";
import { readProtectedApi } from "@/lib/serverApi";

import { Export } from "@/components/workspace/UI";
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
          <h1 className="text-4xl font-bold tracking-[-.05em]">Incidents</h1>
          <p className="mt-2 text-muted">Track endpoint failures, threshold breaches, and offline servers.</p>
        </div>
        <Export
          name="incidents"
          headers={["Incident", "State", "Source", "Opened UTC", "Resolved UTC"]}
          rows={incidents.map((i) => [i.title, i.status, i.sourceType, i.openedAt, i.resolvedAt])}
        />
        <nav aria-label="Filter incidents" className="flex gap-1 rounded-lg border border-line p-1">
          {filters.map(({ value, label }) => (
            <Link
              key={value}
              href={value ? `/incidents?status=${value}` : "/incidents"}
              aria-current={selected === value ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm ${selected === value ? "bg-brand/10 text-brand" : "text-muted hover:bg-canvas"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="grid gap-4">
        {incidents.length ? (
          incidents.map((incident) => <IncidentCard key={incident.id} incident={incident} />)
        ) : (
          <EmptyState
            icon={ShieldCheck}
            title={selected ? `No ${selected} incidents` : "No incidents recorded"}
            description={
              selected
                ? "Change the filter to see other incidents."
                : "Endpoint failures, threshold breaches, and offline servers will appear here."
            }
          />
        )}
      </div>
    </section>
  );
}
