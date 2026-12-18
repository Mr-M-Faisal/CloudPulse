"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "../workspace/UI";
import { useRouter } from "next/navigation";
import { Check, Copy, Radio } from "lucide-react";
import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";
import { api, apiErrorMessage } from "@/lib/axios";
import InstallationHelp from "./InstallationHelp";

export function SetupSteps({ step }) {
  return (
    <ol className="my-5 grid grid-cols-3 gap-2 text-xs font-semibold sm:text-sm">
      {["Register Server", "Install Agent", "Start Monitoring"].map((name, i) => (
        <li
          key={name}
          aria-current={step === i + 1 ? "step" : undefined}
          className={"border-t-2 pt-2 " + (step > i ? "border-brand text-brand" : "border-line text-muted")}
        >
          {i + 1}. {name}
        </li>
      ))}
    </ol>
  );
}

export default function AgentSetup({ server }) {
  const { toast } = useWorkspace();
  const router = useRouter();
  const stream = useDashboardSocket();
  const count = stream?.readingsByServer[server.id]?.count;
  const path = "/servers/" + server.id;
  const [manage, toggle] = useState(false);
  const [state, setState] = useState(server.setupState);
  const [expires, setExpires] = useState(server.setupExpiresAt);
  const [result, setResult] = useState(null);
  const [clock, setClock] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [success, setSuccess] = useState(false);
  const active = Boolean(server.lastSeenAt) && server.status !== "revoked";
  const pending = ["waiting", "enrolled", "expired", "failed"].includes(state);
  const watching = !success && (pending || (!active && server.status !== "revoked"));
  const seconds = expires && clock ? Math.max(0, Math.ceil((Date.parse(expires) - clock) / 1000)) : null;
  const expired = state === "expired" || (state === "waiting" && seconds === 0);

  async function generate(replace) {
    if (
      replace &&
      !window.confirm(
        "Install a replacement agent for " +
          server.name +
          "? Any active key stops working after the replacement sends a reading.",
      )
    )
      return;
    setSuccess(false);
    setBusy(true);
    setError("");
    setCopied(false);
    setResult(null);
    try {
      const { data } = await api.post(path + "/enrollment", { replace }, { timeout: 90000 });
      setResult(data);
      setExpires(data.expiresAt);
      setClock(Date.now());
      setState("waiting");
    } catch (err) {
      if (err.response?.status === 409) setLegacy(true);
      setError(apiErrorMessage(err, "Could not load the command. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (server.lastSeenAt || server.setupState) return;
    try {
      if (sessionStorage.getItem("newServer") !== server.id) return;
      sessionStorage.removeItem("newServer");
    } catch {
      return;
    }
    void generate(false);
    // Only a registration redirect may auto-issue. Refresh never rotates credentials.
  }, [server.id]);

  useEffect(() => {
    if (!expires || state !== "waiting" || expired) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expires, state, expired]);

  useEffect(() => {
    if (!watching || busy) return;
    const controller = new AbortController();
    let timer;
    async function check() {
      try {
        const { data } = await api.get(path + "/installation-status", { signal: controller.signal });
        if (controller.signal.aborted) return;
        const current = data.server;
        setRetrying(false);
        setState(current.setupState);
        setExpires(current.setupExpiresAt);
        if (current.setupState !== "waiting" || current.setupExpiresAt !== expires) setResult(null);
        if (
          current.status === "online" &&
          !["waiting", "enrolled", "failed", "expired"].includes(current.setupState) &&
          (!server.lastSeenAt || current.installedAt !== server.installedAt)
        ) {
          toggle(false);
          setSuccess(true);
          document.getElementById("telemetry-heading")?.scrollIntoView({ block: "center" });
          router.refresh();
          return;
        }
        if (current.status === "revoked" && !current.setupState && server.status !== "revoked")
          router.refresh();
      } catch {
        if (!controller.signal.aborted) setRetrying(true);
      }
      if (!controller.signal.aborted) timer = setTimeout(check, 12000);
    }
    check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    watching,
    busy,
    count,
    stream?.connectionCount,
    path,
    expires,
    router,
    server.lastSeenAt,
    server.installedAt,
    server.status,
  ]);

  async function stop(revoke) {
    if (
      revoke &&
      !window.confirm(
        "Revoke all agent access for " + server.name + " and cancel setup? History will be retained.",
      )
    )
      return;
    setBusy(true);
    try {
      await api.delete(path + (revoke ? "/agent" : "/enrollment"));
      setResult(null);
      setState(null);
      setSuccess(false);
      setExpires(null);
      if (revoke) router.refresh();
      else router.replace("/servers");
    } catch {
      setError("Could not update agent access. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.command);
      setCopied(true);
      toast("Command copied. Keep it private.");
    } catch {
      setError("Select the entire command and copy it manually.");
    }
  }

  const status = expired
    ? "Setup command expired. Generate a new command and try again."
    : state === "enrolled"
      ? "Waiting for the first reading from the new agent"
      : state === "failed"
        ? "Installation failed. Review the terminal and generate a new command."
        : "Waiting for installation";

  if ((active || success) && !pending && !manage)
    return (
      <div className="flex items-center gap-3">
        <button className="action action-secondary" onClick={() => toggle(true)}>
          Manage Agent
        </button>
        {success && (
          <p role="status" className="text-brand">
            Connected successfully
          </p>
        )}
      </div>
    );
  return (
    <section className="panel grid min-w-0 gap-4 p-5 sm:p-7">
      {manage && !pending && (
        <button className="justify-self-start text-brand" onClick={() => toggle(false)}>
          Close management
        </button>
      )}
      {server.status === "revoked" && <p>Agent access revoked. Generate a replacement to reconnect.</p>}
      <h2 className="text-xl font-semibold">Agent information</h2>
      {active && !pending && (
        <details className="text-sm text-muted">
          <summary className="cursor-pointer text-brand">View installation instructions</summary>
          <p>
            To upgrade, move or repair this agent, generate a replacement command and run it on the intended
            Linux host. A successful first reading replaces the old key.
          </p>
        </details>
      )}
      <p className="text-sm text-muted wrap-anywhere">
        {[
          server.provider,
          server.detectedHostname || server.hostname,
          server.os,
          server.agentVersion && "Agent " + server.agentVersion,
          server.installedAt && "First reading " + new Date(server.installedAt).toISOString().slice(0, 10),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {success && (
        <div role="status" className="text-brand">
          <SetupSteps step={3} />
          Connected successfully. CloudPulse is receiving live monitoring data.
        </div>
      )}
      {!success && (!active || pending) && (
        <div className="min-w-0">
          <SetupSteps step={2} />
          <p role="status" className="flex items-center gap-2 font-semibold text-brand">
            <Radio size={18} />
            {status}
          </p>
          {retrying && <p className="text-warning">Reconnecting to CloudPulse…</p>}
          <p className="my-3">
            Copy this command and run it in the terminal on{" "}
            <strong className="wrap-anywhere">{server.name}</strong>. CloudPulse will configure and start the
            agent.
          </p>
          <p className="text-sm text-muted">
            Linux preview · Amazon Linux 2023, Ubuntu 22.04/24.04 or Debian 12 · x86_64 or ARM64 · requires
            sudo, curl and systemd.
          </p>
          {state === "waiting" && !expired && (
            <div className="mt-4 grid min-w-0 gap-3">
              {result ? (
                <>
                  <code className="whitespace-pre-wrap max-h-36 overflow-auto rounded-xl bg-canvas p-4 font-mono text-xs leading-5 break-all select-all">
                    {result.command}
                  </code>
                  <button disabled={busy} onClick={copy} className="action action-primary">
                    {copied ? (
                      <>
                        <Check size={16} /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy size={16} /> Copy Installation Command
                      </>
                    )}
                  </button>
                  <p className="text-sm text-warning">
                    Contains a temporary credential. Run only on this server. Do not share it.
                  </p>
                  <a className="text-sm text-brand" href={result.scriptUrl} target="_blank" rel="noreferrer">
                    View Installation Script ↗
                  </a>
                </>
              ) : (
                <p>For security, previous commands are hidden. Generate a new one if needed.</p>
              )}
              {seconds !== null && (
                <p className="font-mono text-sm">
                  Expires in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
                </p>
              )}
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          className="action action-secondary"
          disabled={busy}
          onClick={() => generate(legacy || active || server.status === "revoked")}
        >
          {busy
            ? "Please wait…"
            : active || legacy
              ? "Generate replacement setup command"
              : "Generate New Command"}
        </button>
        {pending && (
          <button disabled={busy} onClick={() => stop(false)} className="text-sm text-muted">
            Cancel Setup
          </button>
        )}
        {server.status !== "revoked" && (
          <button disabled={busy} onClick={() => stop(true)} className="text-sm text-danger">
            Revoke agent access
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <InstallationHelp />
    </section>
  );
}
