"use client";

import { ArrowUpRight, Server } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import MonitoringDashboard from "@/components/dashboard/MonitoringDashboard";

export default function DashboardOverview({ servers }) {
  const [selection, setSelection] = useState(servers.find((server) => server.status === "online")?.id);
  const selected = servers.find(({ id }) => id === selection) ?? servers[0];

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">Monitoring overview</h1>
          {selected && <p className="mt-2 break-all text-slate-400">{selected.hostname}</p>}
        </div>
        {selected && (
          <div className="flex max-w-full flex-wrap items-center gap-3">
            <label className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-300">
              <span>Server</span>
              <select
                value={selected.id} onChange={(event) => setSelection(event.target.value)}
                className="max-w-60 min-w-0 rounded-lg border border-white/15 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-300"
              >
                {servers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <Link href={`/servers/${selected.id}`} className="action action-secondary">
              Server details <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
      {selected ? <MonitoringDashboard serverId={selected.id} /> : (
        <section className="panel grid justify-items-start gap-3 p-6 sm:p-8">
          <Server className="text-teal-300" size={26} aria-hidden="true" />
          <h2 className="text-xl font-semibold">No servers registered</h2>
          <p className="text-slate-300">Register a server and start its agent to see live readings here.</p>
          <Link href="/servers/add" className="action action-primary mt-1">Register server</Link>
        </section>
      )}
    </div>
  );
}
