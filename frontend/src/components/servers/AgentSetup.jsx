"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function AgentSetup({ id }) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const api = process.env.NEXT_PUBLIC_API_URL;
    const configured = !api || api === "/api/v1" ? window.location.origin + "/api/v1" : api;
    if (/^https:\/\/[A-Za-z0-9.-]+(:[0-9]+)?\/api\/v1\/?$/.test(configured)) setUrl(configured.replace(/\/$/, ""));
  }, []);
  const valid = /^https:\/\/[A-Za-z0-9.-]+(:[0-9]+)?\/api\/v1$/.test(url);
  const command = `sudo bash agent/install.sh --connect ${url} ${id}`;
  return (
    <section className="panel grid gap-3 p-5">
      <h2 className="text-lg font-semibold">Connect the Linux agent</h2>
      <p>For CPU, memory and disk readings, open a terminal on the Linux server. On Beanstalk, use the environment’s EC2 instance.</p>
      <label className="field">CloudPulse API address
        <input type="url" placeholder="https://your-cloudpulse-api/api/v1" value={url} onChange={e => { setUrl(e.target.value.trim()); setMessage(""); }} />
      </label>
      {!valid && <p className="text-sm text-muted">Enter the reachable HTTPS address of this CloudPulse installation, ending in /api/v1. A remote server needs a connection back to a dashboard running on your PC.</p>}
      {valid && <>
        <p>In the CloudPulse repository on the server, run this command and paste your saved agent token when prompted.</p>
        <code className="break-all">{command}</code>
        <button type="button" className="action action-secondary justify-self-start" onClick={async () => {
          try { await navigator.clipboard.writeText(command); setMessage("Command copied."); }
          catch { setMessage("Select and copy the command above."); }
        }}>Copy setup command</button>
        <p role="status" className="text-sm">{message}</p>
      </>}
      <Link href="/monitors" className="text-brand">Only checking a website’s availability? Add a URL monitor</Link>
    </section>
  );
}
