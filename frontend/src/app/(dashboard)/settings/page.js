"use client";
import { useWorkspace } from "@/components/workspace/UI";
import Customize, { Preferences } from "@/components/workspace/Customize";
import { Shortcuts } from "@/components/layout/Navbar";
import { Appearance } from "@/components/workspace/Appearance";
import Link from "next/link";
export default function Settings() {
  const { user, prefs, save, open } = useWorkspace();
  return (
    <section className="cp-stack">
      <header>
        <h1>Settings</h1>
        <p className="text-muted mt-2">Display preferences are saved for your account in this browser.</p>
      </header>
      <div className="grid gap-5 xl:grid-cols-2 items-start">
        <div className="cp-stack">
          <section className="panel cp-stack p-5">
            <h2>Appearance</h2>
            <Appearance value={prefs} change={save} />
          </section>
          <section className="panel cp-stack p-5">
            <h2>Monitoring & display</h2>
            <Preferences />
            {Object.entries({
              collapsed: "Collapse desktop sidebar",
              badge: "Show unread notification count",
              annotations: "Show chart events",
              guide: "Show setup guide for an empty workspace",
            }).map(([k, label]) => (
              <label key={k}>
                <input type="checkbox" checked={prefs[k]} onChange={(e) => save({ [k]: e.target.checked })} />{" "}
                {label}
              </label>
            ))}
            <p className="text-sm text-muted">
              Time settings apply to telemetry and event displays. Refresh changes dashboard summaries only.
              Live readings continue over the socket.
            </p>
          </section>
          <section className="panel p-5 cp-stack">
            <h2>Keyboard shortcuts</h2>
            <Shortcuts />
          </section>
        </div>
        <div className="cp-stack">
          <section className="panel cp-stack p-5">
            <div className="cp-row">
              <h2>Account</h2>
              <button className="text-brand" onClick={() => open("profile")}>
                Account menu
              </button>
            </div>
            <p>
              {user.name} · {user.email}
            </p>
            <Link className="text-brand" href="/alerts">
              Manage email alerts →
            </Link>
          </section>
          <section className="panel p-5 cp-stack">
            <h2>Overview layout</h2>
            <Customize />
          </section>
        </div>
      </div>
    </section>
  );
}
