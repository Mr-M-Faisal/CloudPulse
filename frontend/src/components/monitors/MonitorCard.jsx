"use client";

import { useState } from "react";
import ManageActions from "@/components/reliability/ManageActions";
import { getHealthChecks, removeMonitor, updateMonitor } from "@/services/monitorService";
import { Pin, Export, Stamp } from "../workspace/UI";
import MonitorForm from "./MonitorForm";

const statusStyle = {
  up: ["Up", "text-brand"],
  down: ["Down", "text-danger"],
  pending: ["Pending", "text-warning"],
  paused: ["Paused", "text-muted"],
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
    await loadChecks();
  }
  async function loadChecks() {
    setChecks(null);
    setCheckError(false);
    try {
      setChecks(await getHealthChecks(monitor.id));
    } catch {
      setCheckError(true);
    }
  }

  return (
    <article id={monitor.id} className="panel grid min-w-0 gap-4 p-5">
      {editing ? (
        <MonitorForm monitor={monitor} close={() => setEditing(false)} />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold wrap-anywhere">
                {monitor.name} <Pin resource={"monitor:" + monitor.id} label={monitor.name} />
              </h2>
              <p className="mt-1 text-sm wrap-anywhere text-muted">{monitor.url}</p>
            </div>
            <span className={`rounded-md bg-canvas px-2 py-1 text-sm font-medium ${color}`}>{label}</span>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted">Response</dt>
              <dd>{monitor.lastStatusCode ?? (failureLabel[monitor.lastError] || "—")}</dd>
            </div>
            <div>
              <dt className="text-muted">Latency</dt>
              <dd>{monitor.lastLatencyMs == null ? "—" : `${monitor.lastLatencyMs} ms`}</dd>
            </div>
            <div>
              <dt className="text-muted">Last check</dt>
              <dd>{monitor.lastCheckedAt ? <Stamp value={monitor.lastCheckedAt} /> : "Pending"}</dd>
            </div>
          </dl>
          <ManageActions
            label="monitor"
            name={monitor.name}
            enabled={monitor.enabled}
            onEdit={() => setEditing(true)}
            onToggle={() => updateMonitor(monitor.id, { enabled: !monitor.enabled })}
            onRemove={() => removeMonitor(monitor.id)}
          />
          <button
            type="button"
            aria-expanded={showChecks}
            className="justify-self-start text-sm text-brand hover:underline"
            onClick={toggleChecks}
          >
            {showChecks ? "Hide recent checks" : "Show recent checks"}
          </button>
          {showChecks &&
            (checkError ? (
              <p role="alert" className="text-sm text-danger">
                Could not load recent checks.{" "}
                <button className="underline" onClick={loadChecks}>
                  Retry
                </button>
              </p>
            ) : checks?.length ? (
              <>
                <Export
                  name="endpoint-checks"
                  headers={["Time UTC", "Passed", "Status", "Latency ms"]}
                  rows={checks.map((c) => [c.checkedAt, c.ok, c.statusCode, c.latencyMs])}
                />
                <ul className="divide-y divide-line text-sm">
                  {checks.map((check) => (
                    <li key={check._id} className="flex flex-wrap justify-between gap-2 py-2">
                      <Stamp value={check.checkedAt} />
                      <span className={check.ok ? "text-brand" : "text-danger"}>
                        {check.ok ? "Passed" : "Failed"} · {check.statusCode ?? failureLabel[check.error]} ·{" "}
                        {check.latencyMs} ms
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-sm text-muted">{checks ? "No checks recorded." : "Loading checks…"}</p>
            ))}
        </>
      )}
    </article>
  );
}
