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
    <section aria-labelledby="service-status" className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="service-status" className="text-lg font-semibold">Service status</h2>
        <button
          type="button"
          onClick={refresh}
          disabled={checking}
          className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm hover:bg-canvas focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60"
        >
          <RefreshCw size={15} aria-hidden="true" />
          Refresh
        </button>
      </div>
      <dl aria-live="polite" className="mt-4 divide-y divide-line">
        {services.map(({ key, label, icon: Icon, healthyStatus }) => {
          const status = checking ? "Checking…" : health[key];
          const statusClass = status === healthyStatus ? "text-success" : "text-muted";

          return (
            <div key={key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-4">
              <dt className="flex items-center gap-3 text-sm font-medium">
                <Icon size={17} aria-hidden="true" className="text-muted" />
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
