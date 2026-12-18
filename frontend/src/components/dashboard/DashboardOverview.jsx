"use client";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  Globe2,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useDashboardSocket } from "./DashboardSocketProvider";
import MonitoringDashboard from "./MonitoringDashboard";
import ServerTable from "../servers/ServerTable";
import { getServerStatus } from "../servers/ServerStatus";
import { EventList } from "../layout/Navbar";
import { Dialog, Pin, Stamp, useWorkspace } from "../workspace/UI";
import Customize from "../workspace/Customize";
import { incidentEvents, useResource, useIncidents } from "../workspace/resources";

function Summary({ rows }) {
  return (
    <div className="cp-summary">
      {rows.map(([Icon, title, value, detail, href, color]) => (
        <Link href={href} className="panel" key={title}>
          <div className="cp-row">
            <span className="cp-tools">
              <Icon size={16} className={color} />
              {title}
            </span>
            <ArrowUpRight size={14} />
          </div>
          <strong>{value ?? "—"}</strong>
          <small>{detail}</small>
        </Link>
      ))}
    </div>
  );
}
function ContainerPins({ server }) {
  const { prefs } = useWorkspace();
  const { data, error } = useResource("/docker/" + server.id);
  return prefs.pins
    .filter((key) => key.startsWith("container:" + server.id + ":"))
    .map((key) => {
      const item = data?.latest?.items?.find((c) => c.id === key.split(":")[2]);
      return (
        <span key={key} className="cp-tools">
          <Link href={"/docker?server=" + server.id + (item ? "&container=" + item.id : "")}>
            {server.name} · {item?.name || (error || data ? "Container unavailable" : "Loading…")}
          </Link>
          <Pin resource={key} label={item?.name || "container"} />
        </span>
      );
    });
}
function Costs({ account }) {
  const { data } = useResource("/costs/" + account._id);
  const cache = data?.cache;
  return (
    <Link href="/costs" className="cp-row">
      <span>Cached spend · {account.account}</span>
      <strong>
        {cache?.current != null
          ? cache.current.toFixed(2) + " " + cache.unit + " · " + cache.month
          : "Unavailable"}
      </strong>
    </Link>
  );
}
function Health() {
  const [revision, retry] = useState(0);
  const { data, error } = useResource("/infrastructure-health", revision);
  return (
    <section className="panel cp-stack p-5">
      <Link className="cp-row" href="/infrastructure-health">
        <h2>Health & recommendations</h2>View all →
      </Link>
      {error ? <div role="alert">{error} <button type="button" className="action action-secondary"
        onClick={() => retry(value => value + 1)}>Retry health review</button></div> :
        data?.records.map((r) => (
          <div key={r.serverId}>
            <div className="cp-row">
              <Link href={"/servers/" + r.serverId}>{r.name}</Link>
              <strong>
                {r.state} · {r.score ?? "—"}
              </strong>
            </div>
            {r.advice[0] && <p className="text-muted">{r.advice[0].action}</p>}
          </div>
        )) ||
        "Analyzing recent coverage…"}
    </section>
  );
}
export default function DashboardOverview({ servers }) {
  const { prefs, open, save, reload } = useWorkspace();
  const [custom, setCustom] = useState(false);
  const [selection, select] = useState(servers.find((s) => s.status === "online")?.id);
  const selected = servers.find((s) => s.id === selection) || servers[0];
  const { statusesByServer, readingsByServer } = useDashboardSocket();
  const status = (s) => getServerStatus(s.status, s.statusUpdatedAt, statusesByServer[s.id]);
  const offline = servers.filter((s) => status(s) === "offline"),
    online = servers.filter((s) => status(s) === "online");
  const monitors = useResource("/monitors"),
    incidents = useIncidents(),
    alerts = useResource("/alerts");
  const visible = (name) => !prefs.hidden.includes(name);
  const delivery = useResource(
    (visible("delivery") || visible("activity") || prefs.pins.some((p) => p.startsWith("project:"))) &&
      "/deployments",
  ).data;
  const billing = useResource(visible("delivery") && "/costs").data;
  const inventory = useResource(selected && visible("containers") && "/docker/" + selected.id).data?.latest;
  const sites = monitors.data?.monitors,
    events = incidents.data?.incidents;
  const active = sites?.filter((m) => m.enabled),
    up = active?.filter((m) => m.status === "up");
  const issues = events?.filter((i) => i.status === "open");
  const favorites = servers.filter(
    (s) => status(s) !== "revoked" && prefs.pins.some((p) => p.startsWith("container:" + s.id + ":")),
  );
  const pins = [
    ...servers.map((s) => ["server:" + s.id, s.name, "/servers/" + s.id]),
    ...(sites || []).map((m) => ["monitor:" + m.id, m.name, "/monitors#" + m.id]),
    ...(delivery?.projects || []).map((p) => ["project:" + p._id, p.name, "/deployments#" + p._id]),
  ].filter(([id]) => prefs.pins.includes(id));
  const activity = [
    ...incidentEvents(events),
    ...servers.flatMap((s) =>
      [
        ["registered", s.createdAt],
        ["agent installed", s.installedAt],
      ]
        .filter(([, time]) => time)
        .map(([event, time]) => ({
          title: s.name,
          time,
          key: event + s.id,
          href: "/servers/" + s.id,
          event,
        })),
    ),
    ...(delivery?.runs || []).slice(0, 8).map((r) => ({
      key: r._id,
      title: delivery.projects.find((p) => p._id === r.project)?.name,
      time: r.end || r.start,
      event: r.kind + " · " + r.status,
      href: "/deployments/" + r._id,
    })),
  ]
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time))
    .slice(0, 6);
  const attention = [
    ...(issues || []).map((i) => [i.title, "/incidents#" + i.id]),
    ...offline
      .filter((s) => !issues?.some((i) => i.serverId === s.id && i.sourceType === "offline"))
      .map((s) => [s.name + " offline", "/servers/" + s.id]),
    ...(active || [])
      .filter((m) => m.status === "down" && !issues?.some((i) => i.sourceId === m.id))
      .map((m) => [m.name + " unavailable", "/monitors#" + m.id]),
    ...online
      .filter((s) =>
        alerts.data?.alerts.some(
          (rule) =>
            rule.enabled &&
            rule.serverId === s.id &&
            readingsByServer[s.id]?.latest[rule.metric] >= rule.threshold,
        ),
      )
      .map((s) => [s.name + " · threshold reached", "/servers/" + s.id]),
  ];
  const accounts = billing?.accounts.filter((a) => a.enabled) || [];
  const blocks = {
    summary: (
      <Summary
        rows={[
          [
            Server,
            "Servers",
            servers.length,
            online.length + " online · " + offline.length + " offline",
            "/servers",
            "text-accent",
          ],
          [
            Globe2,
            "Endpoints up",
            active?.length ? up.length + " / " + active.length : null,
            active?.length ? "Latest checks" : sites ? "No active monitors" : "Awaiting data",
            "/monitors",
            "text-success",
          ],
          [
            ShieldAlert,
            "Open incidents",
            issues?.length,
            events?.length === 100 ? "Latest 100 incidents" : "Unresolved events",
            "/incidents?status=open",
            issues?.length ? "text-danger" : "text-success",
          ],
          [
            Activity,
            "Active rules",
            alerts.data?.alerts.filter((a) => a.enabled).length,
            "Monitoring thresholds",
            "/alerts",
            "text-warning",
          ],
        ]}
      />
    ),
    attention: attention.length > 0 && (
      <div className="cp-attention">
        <TriangleAlert size={17} />
        <strong>Needs attention</strong>
        {attention.slice(0, 3).map(([title, href]) => (
          <Link key={href} href={href}>
            {title} ↗
          </Link>
        ))}
        {attention.length > 3 && <span>+{attention.length - 3} more</span>}
      </div>
    ),
    favorites: !!(pins.length + favorites.length) && (
      <div className="cp-tools">
        <Star size={15} /> Favorites{" "}
        {favorites.map((s) => (
          <ContainerPins key={s.id} server={s} />
        ))}
        {pins.map(([id, name, href]) => (
          <span className="cp-tools ml-2" key={id}>
            <Link href={href}>{name}</Link>
            <Pin resource={id} label={name} />
          </span>
        ))}
      </div>
    ),
    telemetry: selected && (
      <MonitoringDashboard key={selected.id} serverId={selected.id} serverStatus={status(selected)}>
        <label className="cp-tools">
          Server{" "}
          <select className="cp-select" value={selected.id} onChange={(e) => select(e.target.value)}>
            {servers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </MonitoringDashboard>
    ),
    fleet: !!servers.length && (
      <section>
        <div className="cp-row mb-3">
          <h2>Server fleet</h2>
          <Link className="text-brand" href="/servers">
            View all servers →
          </Link>
        </div>
        <ServerTable servers={servers.slice(0, 5)} compact className="" />
      </section>
    ),
    activity: !!activity.length && (
      <section className="panel p-5">
        <h2>Recent activity</h2>
        <EventList events={activity} />
      </section>
    ),
    delivery: (!!delivery?.projects.length || !!accounts.length) && (
      <section className="panel p-5 cp-stack">
        <h2>Connected services</h2>
        {!!delivery?.projects.length && (
          <Link href="/deployments">
            {delivery.projects.length} projects · {delivery.runs.filter((r) => r.status === "failed").length}{" "}
            failed in {delivery.runs.length} recent runs →
          </Link>
        )}
        {accounts.slice(0, 3).map((a) => (
          <Costs account={a} key={a._id} />
        ))}
      </section>
    ),
    health: !!servers.length && <Health />,
    containers: selected && (
      <Link className="panel p-5 cp-row" href={"/docker?server=" + selected.id}>
        <span className="cp-tools">
          <Boxes size={18} />
          {selected.name} · Docker
        </span>
        {inventory?.state === "ok"
          ? inventory.items.filter((c) => c.state === "running").length +
            " running · " +
            inventory.items.filter((c) => c.health === "unhealthy").length +
            " unhealthy"
          : inventory?.state || "No inventory"}{" "}
        →
      </Link>
    ),
  };
  return (
    <div className="cp-stack">
      <header className="cp-row">
        <div>
          <h1>Overview</h1>
          <p className="text-muted mt-1 text-xs">
            Monitor summary updated <Stamp value={monitors.updated} />
          </p>
        </div>
        <div className="cp-tools">
          <button
            className="action action-secondary"
            title="Refresh dashboard"
            aria-label="Refresh dashboard"
            onClick={reload}
          >
            <RefreshCw size={15} />
          </button>
          <button className="action action-secondary" onClick={() => setCustom(true)}>
            <SlidersHorizontal size={15} />
            Customize
          </button>
          <button className="action action-primary" onClick={() => open("create")}>
            <Plus size={16} />
            Add
          </button>
        </div>
      </header>
      {custom && (
        <Dialog title="Customize dashboard" close={() => setCustom(false)}>
          <Customize />
        </Dialog>
      )}
      {[monitors, alerts, incidents].some((r) => r.error) && (
        <p role="alert" className="text-warning">
          Some summaries are unavailable.{" "}
          <button className="underline" onClick={reload}>
            Retry
          </button>
        </p>
      )}
      {prefs.guide && !servers.length && sites?.length === 0 && (
        <section className="panel p-5 cp-stack">
          <div className="cp-row">
            <h2>Start monitoring</h2>
            <button className="text-muted" onClick={() => save({ guide: false })}>
              Dismiss
            </button>
          </div>
          <p className="text-muted">
            Install an agent for host readings or check a public endpoint. Once a host is registered, set a
            threshold and return here for live metrics.
          </p>
          <div className="cp-tools">
            <Link className="action action-primary" href="/servers/add">
              Connect first server
            </Link>
            <Link className="action action-secondary" href="/monitors">
              Monitor an endpoint
            </Link>
            <Link className="action action-secondary" href="/alerts">
              Set an alert
            </Link>
          </div>
        </section>
      )}
      {prefs.order.map((k) => (visible(k) && blocks[k] ? <div key={k}>{blocks[k]}</div> : null))}
    </div>
  );
}
