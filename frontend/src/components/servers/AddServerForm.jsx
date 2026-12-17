"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { apiErrorMessage } from "@/lib/axios";
import { registerServer } from "@/services/serverService";
import { SetupSteps } from "./AgentSetup";

const providers = ["Amazon Web Services", "Microsoft Azure", "Google Cloud Platform",
  "DigitalOcean", "Other VPS", "Local Linux Server", "Other"];

export default function AddServerForm() {
  const router = useRouter();
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function submit(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setBusy(true);
    try {
      const { server } = await registerServer(details);
      // Only a navigation hint. The command never goes into browser storage.
      try { sessionStorage.setItem("newServer", server.id); } catch { /* Manual generation remains available. */ }
      router.replace("/servers/" + server.id);
    } catch (error) {
      setError(apiErrorMessage(error, "Could not register the server. Check Servers before retrying."));
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="register-title" onCancel={() => router.replace("/servers")}
      className="panel m-auto w-[min(34rem,94vw)] bg-surface p-5 text-ink backdrop:bg-black/70 sm:p-8">
      <div className="flex items-center justify-between">
        <h1 id="register-title" className="text-3xl font-semibold tracking-tight">Add server</h1>
        <Link aria-label="Close" href="/servers"><X size={20} /></Link>
      </div>
      <SetupSteps step={1} />
      <form onSubmit={submit} method="post" className="grid gap-4">
        <label className="field">Server name
          <input name="name" maxLength={100} placeholder="Smart Safar Production" required />
        </label>
        <label className="field">Cloud provider (optional)
          <select name="provider"><option value="">Choose a provider</option>
            {providers.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label className="field">Hostname or IP address (optional)
          <input name="hostname" maxLength={253} autoCapitalize="none" spellCheck={false} placeholder="Detect automatically" />
        </label>
        <p className="text-sm text-muted">Private hosts work too. Your server only needs outbound HTTPS access.</p>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button className="action action-primary" disabled={busy}>
          {busy ? "Registering…" : "Continue to Installation"} <ArrowRight size={16} />
        </button>
        <Link href="/monitors" className="text-sm text-brand">Only checking a website or API? Create a URL monitor instead.</Link>
      </form>
    </dialog>
  );
}
