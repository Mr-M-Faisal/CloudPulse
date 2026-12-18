"use client";
import { Pin } from "@/components/workspace/UI";

import { useState } from "react";
import {
  useData,
  Page,
  Cards,
  Table,
  Select,
  Field,
  Plot,
  fmt,
  date,
  button,
} from "@/components/insights/Shared";
import { formatDuration } from "@/utils/metricFormat";

const statuses = {
  missing: "Docker is not detected on this server. Your normal server monitoring is still active.",
  disabled: "Docker monitoring is disabled.",
  denied: "Permission denied. Check the stats helper.",
  partial: "Inventory incomplete. Missing-container alerts paused.",
  unavailable: "Engine unavailable or helper timed out.",
};
const mib = (n) => (n == null ? "—" : fmt(n / 1048576) + " MiB");

export default function Docker() {
  const servers = useData("/servers");
  const [choice, choose] = useState("");
  const list = servers.data?.servers || [];
  const server =
    list.find((s) => s.id === (choice || new URLSearchParams(location.search).get("server"))) || list[0];
  return (
    <Page title="Docker" subtitle="Read-only container inventory and utilization. One CPU core equals 100%.">
      {servers.feedback}
      {server ? (
        <>
          <Select
            label="Server"
            value={server.id}
            change={choose}
            options={list.map((s) => [s.id, s.name])}
          />
          <Inventory key={server.id} server={server} />
        </>
      ) : (
        servers.data && <p>Add a Linux server to begin.</p>
      )}
    </Page>
  );
}

function Inventory({ server }) {
  const base = "/docker/" + server.id;
  const inventory = useData(base, 60000);
  const [search, filter] = useState(""),
    [state, select] = useState("All"),
    [selected, open] = useState(() => {
      const id = new URLSearchParams(location.search).get("container");
      return /^[a-f0-9]{64}$/.test(id) ? id : "";
    });
  const [range, period] = useState("1h");
  const detail = useData(selected && base + "/history/" + selected + "?range=" + range, 60000);
  const latest = inventory.data?.latest;
  const rows = latest?.items || [];
  const rules = inventory.data?.rules || [];
  const count = (s) => rows.filter((r) => r.state === s).length;
  const row = rows.find((c) => c.id === selected);
  const rule = rules.find((x) => x.name === row?.name);
  const history = detail.data || [];
  const show = rows.filter(
    (r) =>
      (state === "All" || r.state === state || r.health === state) &&
      (r.name + " " + r.image).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      {inventory.feedback}
      <div className="panel grid gap-2 p-5 text-sm">
        <p>Last inventory · {date(latest?.time)}</p>
        {latest && latest.state !== "disabled" && Date.now() - Date.parse(latest.time) > 240000 && (
          <p className="text-warning">Stale snapshot. Check the agent and timer.</p>
        )}
        <p>
          {latest
            ? statuses[latest.state]
            : inventory.data &&
              "Waiting for a 1.1.0 agent or newer. Older versions continue reporting host metrics."}
        </p>
        <details>
          <summary className="cursor-pointer text-brand">Enable container monitoring</summary>On a managed
          1.1.0 host with Docker already installed, ask an administrator to run{" "}
          <code>sudo bash /opt/cloudpulse-agent/current/docker-monitor.sh enable</code>. This starts a local
          statistics timer and restarts only the CloudPulse agent. Use disable to turn it off.
        </details>
      </div>
      {["ok", "partial"].includes(latest?.state) && (
        <>
          <Cards
            values={{
              Total: rows.length,
              Running: count("running"),
              Stopped: count("exited") + count("dead") + count("stopped"),
              Unhealthy: rows.filter((r) => r.health === "unhealthy").length,
              Restarting: count("restarting"),
              "Reported memory": mib(
                rows.some((r) => r.memory != null) ? rows.reduce((s, r) => s + (r.memory || 0), 0) : null,
              ),
            }}
          />
          <div className="flex flex-wrap gap-3">
            <Field label="Search name or image" value={search} onChange={(e) => filter(e.target.value)} />
            <Select
              label="State"
              value={state}
              change={select}
              options={["All", ...new Set(rows.map((r) => r.state)), "unhealthy"]}
            />
          </div>
          <Table
            head={[
              "Container",
              "Image",
              "Server",
              "Status",
              "CPU %",
              "Memory",
              "RX / TX B/s",
              "Restarts",
              "Uptime",
              "Updated",
            ]}
            rows={show.map((c) => [
              <button key={c.id} className="text-brand underline" onClick={() => open(c.id)}>
                {c.name}
              </button>,
              c.image,
              server.name,
              [c.state, c.health].filter(Boolean).join(" · "),
              fmt(c.cpu),
              mib(c.memory),
              fmt(c.rxRate) + " / " + fmt(c.txRate),
              c.restarts,
              c.started && c.state === "running"
                ? formatDuration(Date.parse(latest.time) / 1000 - c.started)
                : "—",
              date(latest.time),
            ])}
          />
        </>
      )}
      {row && (
        <>
          <div className="panel grid gap-3 p-5">
            <h2 className="text-xl font-semibold">
              {row.name} · {row.state}{" "}
              <Pin resource={"container:" + server.id + ":" + row.id} label={row.name} />
            </h2>
            <p className="text-sm text-muted">
              {row.id} · Created {date(row.created * 1000)} · Started {date(row.started * 1000)} · Limit{" "}
              {mib(row.limit)} · {fmt(row.percent)}% · Processes {fmt(row.processes)}
            </p>
            <p>
              RX / TX {fmt(row.rx)} / {fmt(row.tx)} bytes · Read / write {fmt(row.read)} / {fmt(row.write)}{" "}
              bytes
            </p>
            <form
              key={row.id}
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                inventory.act("put", base + "/rules", {
                  name: row.name,
                  cpu: +f.get("cpu"),
                  memory: +f.get("memory"),
                  restarts: +f.get("restarts"),
                  cooldown: +f.get("cooldown"),
                  emailEnabled: f.has("email"),
                });
              }}
            >
              <p className="sm:col-span-2">
                Watch this name for missing, stopped or unhealthy states and threshold breaches. Remove the
                watch before planned downtime.
              </p>
              {Object.entries({
                cpu: ["CPU %", 90],
                memory: ["Memory % of limit", 90],
                restarts: ["Lifetime restarts", 5],
                cooldown: ["Cooldown minutes", 30],
              }).map(([key, [label, n]]) => (
                <Field
                  key={key}
                  name={key}
                  label={label}
                  type="number"
                  min="1"
                  required
                  defaultValue={rule?.[key] ?? n}
                />
              ))}
              <label>
                <input name="email" type="checkbox" defaultChecked={rule?.emailEnabled} /> Email incidents
              </label>
              <button className="action action-primary" disabled={inventory.busy}>
                {rule ? "Update watch" : "Watch container"}
              </button>
            </form>
            <Select label="History" value={range} change={period} options={["1h", "6h", "24h", "7d"]} />
          </div>
          {detail.feedback}
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              ["CPU %", { cpu: "CPU" }],
              ["Memory bytes", { memory: "Used" }],
              ["Network B/s", { rxRate: "RX", txRate: "TX" }],
              ["Block I/O B/s", { readRate: "Read", writeRate: "Write" }],
            ].map(([title, fields]) => (
              <Plot key={title} title={title} fields={fields} range={range} data={history} />
            ))}
          </div>
          <Table
            head={["Time", "State", "Health", "Restarts"]}
            rows={history
              .slice()
              .reverse()
              .map((p) => [date(p.time), p.state, p.health, p.restarts])}
          />
        </>
      )}
      {rules.map((r) => (
        <div key={r._id} className="flex items-center justify-between">
          {r.name}
          <button className={button} onClick={() => inventory.act("delete", base + "/rules/" + r._id)}>
            Remove watch
          </button>
        </div>
      ))}
    </>
  );
}
