"use client";
import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import MonitoringDashboard from "../dashboard/MonitoringDashboard";
import { useDashboardSocket } from "../dashboard/DashboardSocketProvider";
import { Stamp, Pin, Skeleton, useWorkspace } from "../workspace/UI";
import { useResource } from "../workspace/resources";
import CloudWatchPanel from "./CloudWatchPanel";
import ServerStatus, { getServerStatus } from "./ServerStatus";
import AgentSetup from "./AgentSetup";
import RemoveServerButton from "./RemoveServerButton";
import { alertMetricLabels } from "@/utils/alertMetrics";

export default function ServerDetail({ server: s }) {
  const path = usePathname(),
    params = useSearchParams(),
    { setDetail, reload } = useWorkspace();
  useEffect(() => {
    setDetail({ path, name: s.name });
    return () => setDetail(null);
  }, [path, setDetail, s.name]);
  const { statusesByServer, readingsByServer } = useDashboardSocket();
  const status = getServerStatus(s.status, s.statusUpdatedAt, statusesByServer[s.id]);
  const tabs = ["Overview", "Metrics", "Alerts", "Incidents", "Settings"];
  const tab = tabs.find((t) => t.toLowerCase() === params.get("tab")) || "Overview";
  const list = ["Alerts", "Incidents"].includes(tab) && tab.toLowerCase();
  const { data, error } = useResource(list && "/" + list);
  const related = data?.[list]?.filter((row) => row.serverId === s.id);
  const latest = [s.lastSeenAt, readingsByServer[s.id]?.lastSeenAt].filter(Boolean).sort().at(-1);
  return (
    <div className="cp-stack">
      <header>
        <div className="cp-tools">
          <h1>{s.name}</h1>
          <Pin resource={"server:" + s.id} label={s.name} />
          <ServerStatus status={status} serverId={s.id} statusUpdatedAt={s.statusUpdatedAt} />
        </div>
        <div className="cp-tools text-muted mt-2 text-xs">
          {[s.provider, s.detectedHostname || s.hostname, s.os, s.agentVersion && "Agent " + s.agentVersion]
            .filter(Boolean)
            .join(" · ")}{" "}
          <span>· Last seen {latest ? <Stamp value={latest} /> : "Waiting for first sample"}</span>
        </div>
      </header>
      <nav className="cp-subnav" aria-label="Server sections">
        {tabs.map((t) => (
          <Link
            key={t}
            aria-current={tab === t ? "page" : undefined}
            scroll={false}
            href={t === "Overview" ? path : path + "?tab=" + t.toLowerCase()}
          >
            {t}
          </Link>
        ))}
        <Link href={"/docker?server=" + s.id}>Docker ↗</Link>
      </nav>
      <details className="cp-more justify-self-start">
        <summary className="text-muted cursor-pointer">More actions</summary>
        <div className="panel p-4 mt-2">
          <p className="mb-2">Manage registration for {s.name}</p>
          <RemoveServerButton id={s.id} name={s.name} />
        </div>
      </details>
      <div hidden={tab !== "Overview" && tab !== "Settings"}>
        <AgentSetup server={s} />
      </div>
      {tab === "Settings" && (
        <section className="panel cp-stack p-5">
          <h2>Server registration</h2>
          <p>ID · {s.id}</p>
          <p>
            Registered <Stamp value={s.createdAt} />
          </p>
        </section>
      )}
      {list && (
        <section className="panel cp-stack p-5">
          <div className="cp-row">
            <h2>{tab}</h2>
            <Link className="text-brand" href={"/" + list}>
              Manage {list} →
            </Link>
          </div>
          {error ? (
            <button onClick={reload}>{error} Retry</button>
          ) : !related ? (
            <Skeleton />
          ) : related.length ? (
            related.map((r) => (
              <Link className="cp-row" key={r.id} href={"/" + list + "#" + r.id}>
                <strong>{r.title || alertMetricLabels[r.metric] + " ≥ " + r.threshold + "%"}</strong>
                {r.status || (r.enabled ? "Enabled" : "Paused")}
              </Link>
            ))
          ) : (
            "No matching records in recent results."
          )}
        </section>
      )}
      {["Overview", "Metrics"].includes(tab) && (
        <>
          <MonitoringDashboard serverId={s.id} serverStatus={status} />
          {s.cloudWatchAvailable && <CloudWatchPanel serverId={s.id} />}
        </>
      )}
    </div>
  );
}
