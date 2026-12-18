"use client";

import { useState } from "react";
import { apiErrorMessage } from "@/lib/axios";
import { removeServer } from "@/services/serverService";

export default function RemoveServerButton({ id, name }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirmRemoval() {
    setError("");
    setBusy(true);
    try {
      await removeServer(id);
      window.location.replace("/servers");
    } catch (error) {
      setError(apiErrorMessage(error, "Could not remove the server. Try again."));
      setBusy(false);
    }
  }

  function cancel() {
    setError("");
    setConfirming(false);
  }

  if (!confirming) {
    return (
      <button
        className="action action-secondary text-danger"
        type="button"
        onClick={() => setConfirming(true)}
      >
        Remove server
      </button>
    );
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted">
        Permanently remove {name} and invalidate its agent token? This cannot be undone.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="action bg-[#ad2447] text-white hover:bg-[#90203c]"
          onClick={confirmRemoval}
          disabled={busy}
        >
          {busy ? "Removing…" : "Confirm removal"}
        </button>
        <button type="button" className="action action-secondary" autoFocus onClick={cancel} disabled={busy}>
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
