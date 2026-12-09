"use client";

import { useReliabilityAction } from "@/hooks/useReliabilityAction";
import { createAlert, updateAlert } from "@/services/alertService";
import { alertMetricLabels } from "@/utils/alertMetrics";

export default function AlertRuleForm({ servers, rule, close }) {
  const { busy, error, run } = useReliabilityAction("Could not save the alert rule.");

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const fields = {
      name: values.get("name").trim(),
      metric: values.get("metric"),
      threshold: Number(values.get("threshold")),
      consecutiveReadings: Number(values.get("consecutiveReadings")),
      emailEnabled: values.has("emailEnabled"),
    };

    if (rule) {
      const changes = Object.fromEntries(Object.entries(fields).filter(([key, value]) => value !== rule[key]));
      if (Object.keys(changes).length) run(() => updateAlert(rule.id, changes), close);
      else close();
    } else {
      run(() => createAlert({ ...fields, serverId: values.get("serverId") }), () => form.reset());
    }
  }

  const selectStyle = "rounded-lg border border-white/15 bg-slate-950 px-3 py-2.5 text-base text-slate-100";

  return (
    <form method="post" onSubmit={submit} className="grid gap-4">
      <h2 className="text-xl font-semibold">{rule ? "Edit alert rule" : "Add alert rule"}</h2>
      <label className="field">Rule name
        <input name="name" maxLength={100} defaultValue={rule?.name} placeholder="High CPU usage" required />
      </label>
      {!rule && <label className="field">Server
        <select name="serverId" className={selectStyle} required>
          {servers.map((server) => <option key={server.id} value={server.id}>{server.name}</option>)}
        </select>
      </label>}
      <label className="field">Metric
        <select name="metric" className={selectStyle} defaultValue={rule?.metric}>
          {Object.entries(alertMetricLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field">Threshold (%)
          <input name="threshold" type="number" min={0} max={100} step="any" defaultValue={rule?.threshold ?? 80} required />
        </label>
        <label className="field">Consecutive readings
          <input name="consecutiveReadings" type="number" min={1} max={10} defaultValue={rule?.consecutiveReadings ?? 2} required />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input type="checkbox" name="emailEnabled" className="accent-teal-300" defaultChecked={rule?.emailEnabled} />
        Email me when the incident opens or resolves
      </label>
      {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="action action-primary" disabled={busy}>{busy ? "Saving…" : rule ? "Save rule" : "Add rule"}</button>
        {close && <button type="button" className="action action-secondary" disabled={busy} onClick={close}>Cancel</button>}
      </div>
    </form>
  );
}
