"use client";

import { Database, Radio, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { getServiceHealth } from "@/services/healthService";

const services = [
  { key: "api", label: "Express API", icon: Radio, healthyStatus: "Reachable" },
  { key: "database", label: "MongoDB", icon: Database, healthyStatus: "Connected" },
];

export default function ServiceStatus() {
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    getServiceHealth().then((result) => {
      if (active) {
        setHealth(result);
        setChecking(false);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  async function refresh() {
    setChecking(true);
    setHealth(await getServiceHealth());
    setChecking(false);
  }

  return (
    <section aria-labelledby="service-status" className="rounded-2xl border border-white/10 bg-slate-950/50 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="service-status" className="text-lg font-semibold">Service status</h2>
        <button
          type="button"
          onClick={refresh}
          disabled={checking}
          className="inline-flex items-center gap-2 rounded-md border border-white/15 px-3 py-2 text-sm hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-300 disabled:opacity-60"
        >
          <RefreshCw size={15} aria-hidden="true" />
          Refresh
        </button>
      </div>
      <dl aria-live="polite" className="mt-4 divide-y divide-white/10">
        {services.map(({ key, label, icon: Icon, healthyStatus }) => {
          const status = checking ? "Checking…" : health[key];
          const statusClass = status === healthyStatus ? "text-teal-300" : "text-slate-300";

          return (
            <div key={key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-4">
              <dt className="flex items-center gap-3 text-sm font-medium">
                <Icon size={17} aria-hidden="true" className="text-slate-400" />
                {label}
              </dt>
              <dd className={`text-sm ${statusClass}`}>{status}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
