"use client";

import { Activity, ArrowUpRight, CircleAlert, Plus, Radio, Server } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";
import MonitoringDashboard from "@/components/dashboard/MonitoringDashboard";
import EmptyState from "@/components/layout/EmptyState";
import ServerTable from "@/components/servers/ServerTable";
import { getServerStatus } from "@/components/servers/ServerStatus";

export default function DashboardOverview({ servers }) {
  const [selection, setSelection] = useState(servers.find((server) => server.status === "online")?.id);
  const { statusesByServer } = useDashboardSocket();
  const selected = servers.find(({ id }) => id === selection) ?? servers[0];
  const counts = servers.reduce((totals, server) => {
    const status = getServerStatus(server.status, server.statusUpdatedAt, statusesByServer[server.id]);
    totals[status] = (totals[status] ?? 0) + 1;
    return totals;
  }, {});
  const summary = [
    { title: "Registered servers", value: servers.length, icon: Server, color: "text-brand bg-brand/9" },
    { title: "Online", value: counts.online ?? 0, icon: Radio, color: "text-success bg-success/9" },
    { title: "Pending setup", value: counts.pending ?? 0, icon: Activity, color: "text-warning bg-warning/9" },
    { title: "Offline", value: counts.offline ?? 0, icon: CircleAlert, color: "text-danger bg-danger/9" },
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7 sm:gap-9">
      <header className="overview-heading flex flex-wrap items-end justify-between gap-4 p-5 sm:p-7">
        <div>
          <h1 className="text-3xl font-bold tracking-[-.05em] sm:text-4xl">Monitoring overview</h1>
          <p className="mt-2 text-sm leading-6 text-muted sm:text-base">Server status and resource usage across your infrastructure.</p>
        </div>
        {selected && <Link href="/servers/add" className="action action-primary"><Plus size={17} aria-hidden="true" /> Register server</Link>}
      </header>
      <dl aria-label="Server summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {summary.map(({ title, value, icon: Icon, color }) => (
          <div key={title} className="panel flex min-w-0 flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:p-4">
            <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${color}`}><Icon size={17} aria-hidden="true" /></span>
            <div className="min-w-0">
              <dt className="text-sm leading-5 text-muted">{title}</dt>
              <dd className="font-semibold tracking-tight tabular-nums text-[1.65rem] leading-8">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
      {selected ? (
        <>
          <section aria-labelledby="fleet-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="fleet-heading" className="text-xl font-semibold tracking-tight">Server fleet</h2>
              <Link href="/servers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">View all servers <ArrowUpRight size={15} aria-hidden="true" /></Link>
            </div>
            <ServerTable servers={servers.slice(0, 5)} className="mt-3" />
          </section>
          <MonitoringDashboard serverId={selected.id}>
            <label className="flex min-w-0 items-center gap-2 text-sm font-medium text-muted">
              Server
              <select value={selected.id} onChange={(event) => setSelection(event.target.value)} className="max-w-full min-w-0 rounded-lg border border-line bg-surface px-2.5 py-2 text-sm text-ink sm:max-w-52">
                {servers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          </MonitoringDashboard>
        </>
      ) : (
        <EmptyState icon={Server} title="Register your first server" description="Register a Linux server and run its agent to start receiving live metrics.">
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/servers/add" className="action action-primary"><Plus size={17} aria-hidden="true" /> Register server</Link>
            <Link href="/monitors" className="action action-secondary">Monitor an endpoint</Link>
          </div>
        </EmptyState>
      )}
    </div>
  );
}
