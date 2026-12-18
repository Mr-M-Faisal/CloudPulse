"use client";

import { useState } from "react";
import ManageActions from "@/components/reliability/ManageActions";
import { removeAlert, updateAlert } from "@/services/alertService";
import { alertMetricLabels } from "@/utils/alertMetrics";
import AlertRuleForm from "./AlertRuleForm";

export default function AlertCard({ rule, server }) {
  const [editing, setEditing] = useState(false);

  return (
    <article id={rule.id} className="panel grid min-w-0 gap-4 p-5">
      {editing ? (
        <AlertRuleForm rule={rule} close={() => setEditing(false)} />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold wrap-anywhere">{rule.name}</h2>
              <p className="mt-1 text-sm wrap-anywhere text-muted">{server?.name ?? "Registered server"}</p>
            </div>
            <span
              className={`rounded-md bg-canvas px-2 py-1 text-sm ${rule.enabled ? "text-brand" : "text-muted"}`}
            >
              {rule.enabled ? "Enabled" : "Paused"}
            </span>
          </div>
          <p className="text-sm text-muted">
            {alertMetricLabels[rule.metric]} at or above {rule.threshold}% for {rule.consecutiveReadings}{" "}
            consecutive {rule.consecutiveReadings === 1 ? "reading" : "readings"}
            {rule.emailEnabled && " · Email enabled"}
          </p>
          <ManageActions
            label="alert rule"
            name={rule.name}
            enabled={rule.enabled}
            onEdit={() => setEditing(true)}
            onToggle={() => updateAlert(rule.id, { enabled: !rule.enabled })}
            onRemove={() => removeAlert(rule.id)}
          />
        </>
      )}
    </article>
  );
}
