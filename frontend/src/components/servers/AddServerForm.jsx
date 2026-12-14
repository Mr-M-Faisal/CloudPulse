"use client";

import { Copy } from "lucide-react";
import AgentSetup from "./AgentSetup";
import Link from "next/link";
import { useState } from "react";
import { apiErrorMessage } from "@/lib/axios";
import { registerServer } from "@/services/serverService";

export default function AddServerForm() {
  const [registration, setRegistration] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");

  async function submit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setBusy(true);

    try {
      setRegistration(await registerServer(details));
    } catch (error) {
      setError(apiErrorMessage(error, "Could not register the server. Try again."));
    } finally {
      setBusy(false);
    }
  }

  async function copyToken() {
    try {
      await navigator.clipboard.writeText(registration.agentToken);
      setCopyStatus("Agent token copied.");
    } catch {
      setCopyStatus("Select the token field and copy it manually.");
    }
  }

  if (registration) {
    return (
      <div className="panel mt-5 grid gap-4 p-6 sm:p-8">
        <h1 className="text-3xl font-semibold tracking-tight">Server registered</h1>
        <p className="text-muted">Save the agent token securely. CloudPulse shows it only when you register the server.</p>
        <label className="field">
          Agent token
          <input value={registration.agentToken} className="w-full font-mono" spellCheck={false} readOnly onFocus={(event) => event.target.select()} />
        </label>
        <div className="flex flex-wrap gap-3">
          <button className="action action-secondary" type="button" onClick={copyToken}>
            <Copy size={16} aria-hidden="true" /> Copy token
          </button>
          <Link className="action action-primary" href={`/servers/${registration.server.id}`}>View server</Link>
        </div>
        {copyStatus && <p role="status" className="text-sm text-muted">{copyStatus}</p>}
        <AgentSetup id={registration.server.id} />
      </div>
    );
  }

  return (
    <div className="panel mt-5 p-6 sm:p-8">
      <h1 className="text-3xl font-semibold tracking-tight">Register server</h1>
      <form onSubmit={submit} method="post" className="mt-6 grid gap-4">
        <label className="field">
          Server name
          <input name="name" maxLength={100} placeholder="Production worker" required />
        </label>
        <label className="field">
          Hostname or IP address
          <input name="hostname" maxLength={253} autoCapitalize="none" spellCheck={false} placeholder="worker-01.example.com" required />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button className="action action-primary justify-self-start" disabled={busy}>
          {busy ? "Registering…" : "Register server"}
        </button>
      </form>
    </div>
  );
}
