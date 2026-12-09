"use client";

import { useReliabilityAction } from "@/hooks/useReliabilityAction";
import { acknowledgeIncident } from "@/services/incidentService";

export default function AcknowledgeButton({ id }) {
  const { busy, error, run } = useReliabilityAction("Could not acknowledge the incident.");
  return (
    <div>
      <button type="button" className="action action-secondary" disabled={busy}
        onClick={() => run(() => acknowledgeIncident(id))}>Acknowledge</button>
      {error && <p role="alert" className="mt-2 text-sm text-rose-200">{error}</p>}
    </div>
  );
}
