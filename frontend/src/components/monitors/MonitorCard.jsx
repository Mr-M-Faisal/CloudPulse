"use client";

import { useState } from "react";
import ManageActions from "@/components/reliability/ManageActions";
import { getHealthChecks, removeMonitor, updateMonitor } from "@/services/monitorService";
import { formatMetricTime } from "@/utils/metricFormat";
import MonitorForm from "./MonitorForm";

const statusStyle = {
  up: ["Up", "text-teal-300"],
  down: ["Down", "text-rose-300"],
  pending: ["Pending", "text-amber-200"],
  paused: ["Paused", "text-slate-400"],
};

const failureLabel = {
  blocked_address: "Blocked destination",
  timeout: "Timed out",
  unreachable: "Unreachable",
  invalid_url: "Invalid URL",
};

export default function MonitorCard({ monitor }) {
  const [editing, setEditing] = useState(false);
  const [showChecks, setShowChecks] = useState(false);
  const [checks, setChecks] = useState(null);
  const [checkError, setCheckError] = useState(false);
  const [label, color] = statusStyle[monitor.enabled ? monitor.status : "paused"];

  async function toggleChecks() {
    setShowChecks(!showChecks);
    if (showChecks) return;
    setChecks(null);
    setCheckError(false);
    try {
      setChecks(await getHealthChecks(monitor.id));
    } catch {
      setCheckError(true);
    }
  }

  return (
    <article className="panel grid min-w-0 gap-4 p-5">
      {editing ? <MonitorForm monitor={monitor} close={() => setEditing(false)} /> : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold wrap-anywhere">{monitor.name}</h2>
              <p className="mt-1 text-sm wrap-anywhere text-slate-400">{monitor.url}</p>
            </div>
            <span className={`rounded-md bg-white/5 px-2 py-1 text-sm font-medium ${color}`}>{label}</span>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-slate-400">Response</dt><dd>{monitor.lastStatusCode ?? (failureLabel[monitor.lastError] || "—")}</dd></div>
            <div><dt className="text-slate-400">Latency</dt><dd>{monitor.lastLatencyMs == null ? "—" : `${monitor.lastLatencyMs} ms`}</dd></div>
            <div><dt className="text-slate-400">Last check</dt><dd>{monitor.lastCheckedAt ? formatMetricTime(monitor.lastCheckedAt) : "Pending"}</dd></div>
          </dl>
          <ManageActions label="monitor" enabled={monitor.enabled} onEdit={() => setEditing(true)}
            onToggle={() => updateMonitor(monitor.id, { enabled: !monitor.enabled })} onRemove={() => removeMonitor(monitor.id)} />
          <button type="button" aria-expanded={showChecks} className="justify-self-start text-sm text-teal-300 hover:underline" onClick={toggleChecks}>
            {showChecks ? "Hide recent checks" : "Show recent checks"}
          </button>
          {showChecks && (checkError ? <p role="alert" className="text-sm text-rose-200">Could not load recent checks.</p>
            : checks?.length ? (
              <ul className="divide-y divide-white/10 text-sm">
                {checks.map((check) => (
                  <li key={check._id} className="flex flex-wrap justify-between gap-2 py-2">
                    <time dateTime={check.checkedAt} className="text-slate-300">{formatMetricTime(check.checkedAt)}</time>
                    <span className={check.ok ? "text-teal-300" : "text-rose-300"}>
                      {check.ok ? "Passed" : "Failed"} · {check.statusCode ?? failureLabel[check.error]} · {check.latencyMs} ms
                    </span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-400">{checks ? "No checks recorded." : "Loading checks…"}</p>)}
        </>
      )}
    </article>
  );
}
