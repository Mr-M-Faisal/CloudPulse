"use client";

import { useState } from "react";
import { useReliabilityAction } from "@/hooks/useReliabilityAction";
import { createMonitor, updateMonitor } from "@/services/monitorService";

export default function MonitorForm({ monitor, close }) {
  const [url, setUrl] = useState(monitor?.url ?? "");
  const { busy, error, run } = useReliabilityAction("Could not save the monitor.");
  const confirmUrl = !monitor || url !== monitor.url;

  function submit(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const fields = {
      name: values.get("name").trim(),
      url: url.trim(),
      intervalSeconds: Number(values.get("intervalSeconds")),
      failureThreshold: Number(values.get("failureThreshold")),
      expectedStatus: values.get("expectedStatus") === "" ? null : Number(values.get("expectedStatus")),
      emailEnabled: values.has("emailEnabled"),
    };
    if (confirmUrl) fields.authorized = values.has("authorized");

    if (monitor) {
      const changes = Object.fromEntries(Object.entries(fields).filter(([key, value]) => value !== monitor[key]));
      if (Object.keys(changes).length) run(() => updateMonitor(monitor.id, changes), close);
      else close();
    } else {
      const form = event.currentTarget;
      run(() => createMonitor(fields), () => {
        form.reset();
        setUrl("");
      });
    }
  }

  return (
    <form method="post" onSubmit={submit} className="grid gap-4">
      <h2 className="text-xl font-semibold">{monitor ? "Edit monitor" : "Add monitor"}</h2>
      <label className="field">Monitor name
        <input name="name" maxLength={100} defaultValue={monitor?.name} placeholder="Public API" required />
      </label>
      <label className="field">Endpoint URL
        <input name="url" type="url" maxLength={2048} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/health" required />
      </label>
      {confirmUrl && <label className="flex items-start gap-2 text-sm text-slate-300">
        <input type="checkbox" name="authorized" className="mt-1 accent-teal-300" required />
        I have permission to monitor this endpoint.
      </label>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field">Interval (seconds)
          <input name="intervalSeconds" type="number" min={60} max={3600} defaultValue={monitor?.intervalSeconds ?? 60} required />
        </label>
        <label className="field">Failed checks to alert
          <input name="failureThreshold" type="number" min={1} max={5} defaultValue={monitor?.failureThreshold ?? 2} required />
        </label>
      </div>
      <label className="field">Expected HTTP status
        <input name="expectedStatus" type="number" min={200} max={599} defaultValue={monitor?.expectedStatus ?? ""} placeholder="Any 2xx response" />
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input type="checkbox" name="emailEnabled" className="accent-teal-300" defaultChecked={monitor?.emailEnabled} />
        Email me when the incident opens or resolves
      </label>
      {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="action action-primary" disabled={busy}>{busy ? "Saving…" : monitor ? "Save monitor" : "Add monitor"}</button>
        {close && <button type="button" className="action action-secondary" disabled={busy} onClick={close}>Cancel</button>}
      </div>
    </form>
  );
}
