"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Server } from "lucide-react";
import { api } from "@/lib/axios";
import { formatDuration, formatPercent } from "@/utils/metricFormat";
import { Pin, Stamp, Tabs, useWorkspace } from "../workspace/UI";
import { useDashboardSocket } from "../dashboard/DashboardSocketProvider";
import ServerStatus, { getServerStatus } from "./ServerStatus";

function useSnapshots(ids) {
  const { tick } = useWorkspace();
  const [cache, set] = useState({});
  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController(),
      queue = ids.split(",");
    async function worker() {
      while (queue.length && !controller.signal.aborted) {
        const id = queue.shift();
        let reading;
        try {
          const { data } = await api.get("/servers/" + id + "/metrics?limit=1", {
            signal: controller.signal,
          });
          reading = data.metrics[0] ?? null;
        } catch {
          reading = false;
        }
        if (!controller.signal.aborted) set((old) => ({ ...old, [id]: reading }));
      }
    }
    worker();
    worker();
    return () => controller.abort();
  }, [ids, tick]);
  return cache;
}
export default function ServerTable({ servers, className = "mt-5", compact = false }) {
  const { statusesByServer, readingsByServer } = useDashboardSocket();
  const [filter, set] = useState({
    status: "all",
    provider: "",
    query: "",
    sort: "Default",
    view: "list",
    page: 0,
  });
  const { status, provider, query, sort, view, page } = filter;
  const change = (patch) => set({ ...filter, page: 0, ...patch });
  const state = (s) => getServerStatus(s.status, s.statusUpdatedAt, statusesByServer[s.id]);
  const last = (s) => [s.lastSeenAt, readingsByServer[s.id]?.lastSeenAt].filter(Boolean).sort().at(-1);
  const matching = servers.filter(
    (s) =>
      (!provider || s.provider === provider) &&
      [s.name, s.hostname, s.detectedHostname, s.os, s.provider]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const rows = matching.filter((s) => status === "all" || state(s) === status);
  if (sort === "Name") rows.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "Last seen") rows.sort((a, b) => (last(b) || "").localeCompare(last(a) || ""));
  const pages = Math.ceil(rows.length / 8),
    current = Math.max(0, Math.min(page, pages - 1)),
    visible = rows.slice(current * 8, current * 8 + 8);
  const snapshots = useSnapshots(
    compact
      ? ""
      : visible
          .filter((s) => s.lastSeenAt && !readingsByServer[s.id])
          .map((s) => s.id)
          .join(","),
  );
  return (
    <div className={"cp-stack " + className}>
      {!compact && (
        <>
          <div className="cp-row">
            <input
              type="search"
              className="cp-select"
              placeholder="Search servers or hosts"
              aria-label="Search servers"
              value={query}
              onChange={(e) => change({ query: e.target.value })}
            />
            <div className="cp-tools">
              <select
                className="cp-select"
                aria-label="Provider"
                value={provider}
                onChange={(e) => change({ provider: e.target.value })}
              >
                <option value="">All providers</option>
                {[...new Set(servers.map((s) => s.provider).filter(Boolean))].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <select
                aria-label="Sort servers"
                className="cp-select"
                value={sort}
                onChange={(e) => change({ sort: e.target.value })}
              >
                {["Default", "Name", "Last seen"].map((v) => (
                  <option value={v} key={v}>
                    Sort · {v}
                  </option>
                ))}
              </select>
              <Tabs
                label="View"
                value={view}
                options={[
                  ["list", "List"],
                  ["grid", "Grid"],
                ]}
                onChange={(view) => change({ view })}
              />
            </div>
          </div>
          <Tabs
            label="Server status"
            value={status}
            onChange={(status) => change({ status })}
            options={["all", "online", "offline", "pending", "revoked"].map((k) => [
              k,
              k[0].toUpperCase() +
                k.slice(1) +
                " (" +
                matching.filter((s) => k === "all" || state(s) === k).length +
                ")",
            ])}
          />
        </>
      )}
      <ul className={"cp-hosts " + view}>
        {visible.map((s) => {
          const reading = readingsByServer[s.id]?.latest ?? snapshots[s.id];
          return (
            <li className="panel" key={s.id}>
              <div className="cp-tools">
                <Server size={16} className="text-brand" />
                <Link className="font-semibold flex-1" href={"/servers/" + s.id}>
                  {s.name} <ArrowUpRight className="inline" size={13} />
                  <small>
                    {[s.provider, s.detectedHostname || s.hostname, s.os].filter(Boolean).join(" · ") ||
                      "Awaiting agent"}
                  </small>
                </Link>
                <Pin resource={"server:" + s.id} label={s.name} />
              </div>
              <div>
                <ServerStatus status={s.status} statusUpdatedAt={s.statusUpdatedAt} serverId={s.id} />
                <small>
                  {last(s) ? (
                    <>
                      Last seen <Stamp value={last(s)} />
                    </>
                  ) : (
                    "No readings yet"
                  )}
                </small>
              </div>
              {!compact &&
                (reading ? (
                  <dl>
                    {[
                      ["CPU", "cpuUsage"],
                      ["Memory", "memoryUsage"],
                      ["Disk", "diskUsage"],
                      ["Uptime", "uptimeSeconds"],
                    ].map(([label, k]) => (
                      <div key={k}>
                        <dt>{label}</dt>
                        <dd>
                          {reading[k] == null
                            ? "—"
                            : k === "uptimeSeconds"
                              ? formatDuration(reading[k])
                              : formatPercent(reading[k])}
                        </dd>
                        {k !== "uptimeSeconds" && reading[k] != null && (
                          <div className="usage-meter text-accent" aria-hidden>
                            <span style={{ width: reading[k] + "%" }} />
                          </div>
                        )}
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-muted">
                    {reading === false
                      ? "Metrics unavailable"
                      : !last(s) || reading === null
                        ? "No samples"
                        : "Loading last sample…"}
                  </p>
                ))}
            </li>
          );
        })}
      </ul>
      {!visible.length && (
        <p>
          No matches.{" "}
          <button className="text-brand" onClick={() => change({ status: "all", query: "", provider: "" })}>
            Clear filters
          </button>
        </p>
      )}
      {pages > 1 && (
        <footer className="cp-row">
          <button
            className="action action-secondary"
            disabled={!current}
            onClick={() => change({ page: current - 1 })}
          >
            Previous
          </button>
          {current + 1} / {pages}
          <button
            className="action action-secondary"
            disabled={current + 1 === pages}
            onClick={() => change({ page: current + 1 })}
          >
            Next
          </button>
        </footer>
      )}
    </div>
  );
}
