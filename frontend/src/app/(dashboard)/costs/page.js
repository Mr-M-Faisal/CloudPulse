"use client";
import { Export } from "@/components/workspace/UI";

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
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const base = "/costs";
const sum = (rows) => (rows.length ? rows.reduce((n, r) => n + r.amount, 0) : null);
function grouped(rows, key) {
  const map = new Map();
  for (const r of rows) map.set(r[key], (map.get(r[key]) || 0) + r.amount);
  return [...map].sort((a, b) => b[1] - a[1]);
}
function Bars({ title, rows }) {
  return (
    <section className="panel min-w-0 p-4">
      <h2>{title}</h2>
      {rows.length ? (
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={rows.slice(0, 8).map(([name, cost]) => ({ name, cost }))} layout="vertical">
            <XAxis stroke="var(--chart-axis)" type="number" tickFormatter={fmt} />
            <YAxis
              type="category"
              dataKey="name"
              width={120}
              stroke="var(--chart-axis)" tick={{ fontSize: 11 }}
              tickFormatter={(v) => v.slice(0, 18)}
            />
            <Tooltip cursor={{fill:"var(--hover)"}} contentStyle={{ background: "var(--chart-tooltip)", color:"var(--color-ink)", borderColor:"var(--color-line)" }} formatter={fmt} />
            <Bar dataKey="cost" fill="var(--chart-memory)" radius={4} />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <p>No billing records.</p>
      )}
    </section>
  );
}

export default function Costs() {
  const list = useData(base),
    [chosen, choose] = useState("");
  const accounts = list.data?.accounts || [];
  const account = accounts.find((a) => a._id === chosen) || accounts[0];
  function connect(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    list.act("post", base, { ...Object.fromEntries(form), inventory: form.has("inventory") }, (a) =>
      choose(a._id),
    );
  }
  return (
    <Page
      title="Cloud Costs"
      subtitle="AWS Cost Explorer · Cached unblended cost. AWS billing data may be delayed or estimated."
    >
      {list.feedback}
      {list.data && !list.data.principal && (
        <p className="panel p-5">
          AWS is disabled. Ask the operator to configure the CloudPulse IAM principal in Render before
          connecting an account.
        </p>
      )}
      {list.data?.principal && (
        <details open={!account} className="panel p-5">
          <summary className="cursor-pointer font-semibold text-brand">Connect AWS Account</summary>
          <form onSubmit={connect} className="mt-4 grid gap-4 sm:grid-cols-2">
            <p className="sm:col-span-2">
              In IAM choose a role name such as CloudPulseReader. Enter its planned ARN below to create your
              unique trust policy first.
            </p>
            <Field label="AWS account ID" name="account" pattern="[0-9]{12}" required />
            <Field
              label="Role ARN"
              name="role"
              placeholder="arn:aws:iam::123456789012:role/CloudPulseReader"
              required
            />
            <Field label="Resource region" name="region" defaultValue="eu-north-1" required />
            <label>
              <input type="checkbox" name="inventory" /> Review unassociated IPs and unattached volumes
            </label>
            <button className={button} disabled={list.busy}>
              Prepare trust policy
            </button>
          </form>
        </details>
      )}
      {account && (
        <>
          <Select
            label="AWS account"
            value={account._id}
            change={choose}
            options={accounts.map((a) => [a._id, a.account])}
          />
          <Account key={account._id} account={account} list={list} />
        </>
      )}
    </Page>
  );
}
function Account({ account: a, list }) {
  const path = base + "/" + a._id;
  const result = useData(a.enabled ? path : null);
  const [service, set] = useState("All"),
    [from, start] = useState(""),
    [to, end] = useState("");
  const d = result.data?.cache;
  const budgets = list.data.budgets.filter((b) => b.connection === a._id);
  const rows = d?.rows || [];
  const part = rows.filter(
    (r) => (service === "All" || service === r.service) && (!from || from <= r.day) && (!to || to >= r.day),
  );
  const current = sum(part.filter((r) => r.day.startsWith(d.month)));
  const previous = sum(part.filter((r) => r.day.startsWith(d.previous)));
  const sync = (action) =>
    list.act("post", path + "/" + action, action === "enable" ? { acceptCharges: true } : {}, result.reload);
  return (
    <>
      <div className="panel grid gap-3 p-5">
        <p>
          {a.enabled ? "Connected" : "Pending trust"} · {a.role} · {a.region}
        </p>
        {!a.enabled ? (
          <>
            <p>
              In IAM → Roles create a custom trust policy using this JSON. Attach the restricted cost policy
              from the IAM guide. AWS may charge per Cost Explorer request, including pagination and retries.
              Activation starts recurring sync.
            </p>
            <pre className="overflow-auto rounded-lg bg-canvas p-4 text-sm">
              {JSON.stringify(
                {
                  Version: "2012-10-17",
                  Statement: [
                    {
                      Effect: "Allow",
                      Principal: { AWS: list.data.principal },
                      Action: "sts:AssumeRole",
                      Condition: { StringEquals: { "sts:ExternalId": a.external } },
                    },
                  ],
                },
                null,
                2,
              )}
            </pre>
            <button
              className={button}
              disabled={list.busy || !list.data.principal}
              onClick={() => sync("enable")}
            >
              Accept AWS charges and enable sync
            </button>
          </>
        ) : (
          <>
            <p>
              Last successful sync {date(a.synced)} · Next manual refresh {date(a.cooldown)}
            </p>
            {a.error && <p className="text-warning">{a.error}</p>}
            <button
              className={button}
              disabled={list.busy || Date.parse(a.cooldown) > Date.now()}
              onClick={() => sync("sync")}
            >
              Refresh costs
            </button>
          </>
        )}
        <button
          className="text-danger"
          onClick={() =>
            confirm("Remove cached billing data and CloudPulse budgets?") && list.act("delete", path)
          }
        >
          Disconnect AWS Account
        </button>
      </div>
      {result.feedback}
      {d && (
        <>
          <p>
            <Export
              name="filtered-spend"
              headers={["Day UTC", "Service", "Amount", "Currency", "Estimated"]}
              rows={part.map((r) => [r.day, r.service, r.amount, d.unit, r.estimated])}
            />{" "}
            Through the day before {d.end} UTC · {d.unit} ·{" "}
            {rows.some((r) => r.estimated) ? "Includes estimates" : "Reported data"} {d.note}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label="Service"
              options={["All", ...new Set(rows.map((r) => r.service))]}
              value={service}
              change={set}
            />
            <Field
              label="From"
              type="date"
              value={from}
              min={d.previous + "-01"}
              max={to || d.end}
              onChange={(e) => start(e.target.value)}
            />
            <Field
              label="Through"
              type="date"
              value={to}
              min={from || d.previous + "-01"}
              max={d.end}
              onChange={(e) => end(e.target.value)}
            />
          </div>
          <Cards
            values={{
              [d.month]: fmt(current),
              [d.previous]: fmt(previous),
              "Selected change":
                previous > 0 && current != null ? fmt((100 * (current - previous)) / previous) + "%" : "—",
              [d.forecast != null ? "AWS month-end · account" : "Run rate · account"]: fmt(d.estimate),
              "Optimization signals": d.advice.length,
            }}
          />
          <div className="grid gap-4 xl:grid-cols-2">
            <Plot
              title="Daily spending"
              fields={{ cost: d.unit }}
              data={grouped(part, "day")
                .map(([day, cost]) => ({ time: Date.parse(day), cost }))
                .sort((a, b) => a.time - b.time)}
            />
            <Bars
              title="Selected monthly totals"
              rows={[
                [d.previous, previous],
                [d.month, current],
              ].filter((r) => r[1] != null)}
            />
            <Bars title="Top services" rows={grouped(part, "service")} />
            <Bars
              title="Top regions · current month, all services"
              rows={grouped(
                d.regions.filter((r) => r.day.startsWith(d.month)),
                "service",
              )}
            />
          </div>
          <h2 className="text-xl font-semibold">Optimization review</h2>
          <Table
            head={["Resource", "Period", "Priority", "Observation", "Suggested review"]}
            rows={d.advice.map((r) => [r.resource, r.period, r.severity, r.evidence, r.action])}
          />
          {budgets.map((b) => {
            const used = d.unit === b.currency && d.current != null ? (100 * d.current) / b.amount : null;
            return (
              <section key={b._id} className="panel grid gap-3 p-4">
                <h2>
                  {b.name} · {b.amount} {b.currency}
                </h2>
                {used == null ? (
                  "Billing data unavailable"
                ) : (
                  <>
                    <progress className="w-full accent-teal-300" max={100} value={Math.max(0, used)} />
                    <p>
                      {fmt(d.current)} {d.unit} spent · {fmt(used)}% used · {fmt(b.amount - d.current)}{" "}
                      remaining · projected {fmt(d.estimate)} ·{" "}
                      {used >= 100
                        ? "Exceeded"
                        : used >= b.critical
                          ? "Critical"
                          : used >= b.warning
                            ? "Warning"
                            : "Within budget"}
                    </p>
                  </>
                )}
                <button
                  onClick={() => list.act("delete", base + "/budgets/" + b._id)}
                  className="text-danger"
                >
                  Remove budget
                </button>
              </section>
            );
          })}
          <form
            className="panel grid gap-3 p-5 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget),
                value = Object.fromEntries(form);
              for (const k of ["amount", "warning", "critical"]) value[k] = +value[k];
              list.act("post", path + "/budgets", { ...value, emailEnabled: form.has("emailEnabled") });
            }}
          >
            <h2 className="text-lg font-semibold sm:col-span-2">Monthly CloudPulse budget · whole account</h2>
            <Field label="Name" name="name" required />
            <Field label="Currency" name="currency" defaultValue={d.unit} required pattern="[A-Z]{3}" />
            <Field label="Monthly amount" type="number" name="amount" step="0.01" min="0.01" required />
            <Field label="Warning %" name="warning" type="number" defaultValue="75" required />
            <Field label="Critical %" name="critical" type="number" defaultValue="90" required />
            <label>
              <input type="checkbox" name="emailEnabled" /> Email thresholds
            </label>
            <button className={button} disabled={list.busy}>
              Create budget
            </button>
          </form>
        </>
      )}
    </>
  );
}
