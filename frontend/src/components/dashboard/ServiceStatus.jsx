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
    <section aria-labelledby="service-status" className="service-strip">
      <h2 id="service-status">Service status</h2>
      <dl aria-live="polite">
        {services.map(({ key, label, icon: Icon, healthyStatus }) => {
          const status = checking ? "Checking…" : health[key];
          return (
            <div key={key}>
              <dt><Icon size={15} aria-hidden="true" /> {label}</dt>
              <dd className={status === healthyStatus ? "text-success" : "text-muted"}>{status}</dd>
            </div>
          );
        })}
      </dl>
      <button type="button" className="scene-control" aria-label="Refresh service status" title="Refresh service status" disabled={checking} onClick={refresh}>
        <RefreshCw size={15} aria-hidden="true" />
      </button>
    </section>
  );
}
