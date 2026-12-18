"use client";

import { useReliabilityAction } from "@/hooks/useReliabilityAction";
import { api } from "@/lib/axios";

export default function RetryEmail({ id, event }) {
  const { busy, error, run } = useReliabilityAction("Could not schedule this email.");
  return (
    <div>
      <p className="mb-2 text-sm text-warning">Email failed. Check your inbox before requesting one more attempt.</p>
      <button className="action action-secondary" type="button" disabled={busy}
        onClick={() => run(() => api.post(`/incidents/${id}/email/${event}/retry`))}>
        Retry email once
      </button>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
