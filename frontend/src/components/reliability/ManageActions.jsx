"use client";

import { useState } from "react";
import { useReliabilityAction } from "@/hooks/useReliabilityAction";

export default function ManageActions({ enabled, name, label, onEdit, onToggle, onRemove }) {
  const [confirming, setConfirming] = useState(false);
  const { busy, error, run } = useReliabilityAction(`Could not update this ${label}.`);

  return (
    <div className="grid gap-2">
      {confirming ? (
        <>
          <p className="text-sm text-muted">
            Remove {label} “{name}”? This cannot be undone.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="action action-secondary text-danger"
              disabled={busy}
              onClick={() => run(onRemove)}
            >
              Confirm removal
            </button>
            <button
              type="button"
              className="action action-secondary"
              autoFocus
              disabled={busy}
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="action action-secondary" disabled={busy} onClick={onEdit}>
            Edit
          </button>
          <button
            type="button"
            className="action action-secondary"
            disabled={busy}
            onClick={() => run(onToggle)}
          >
            {enabled ? "Pause" : "Resume"}
          </button>
          <button
            type="button"
            className="action action-secondary text-danger"
            disabled={busy}
            onClick={() => setConfirming(true)}
          >
            Remove
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
