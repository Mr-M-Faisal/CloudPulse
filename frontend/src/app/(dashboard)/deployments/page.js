"use client";
import { Pin, Export } from "@/components/workspace/UI";

import { useState } from "react";
import { useData, Page, Cards, Table, Select, Field, fmt, date, button } from "@/components/insights/Shared";
import Link from "next/link";

const path = "/deployments";
const kinds = ["github", "vercel", "render", "codepipeline", "codebuild"];
function policy(f) {
  return {
    servers: f.getAll("servers"),
    monitors: f.getAll("monitors"),
    environment: f.get("environment"),
    policy: {
      failures: +f.get("failures"),
      rate: +f.get("rate"),
      minutes: +f.get("minutes"),
      degradation: +f.get("degradation"),
      emailEnabled: f.has("email"),
    },
  };
}
function Options({ project: p, servers, monitors }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Environment label" name="environment" defaultValue={p?.environment} maxLength={128} />
      {Object.entries({
        failures: ["Consecutive failures", 1],
        minutes: ["Duration limit in minutes", 0],
        rate: ["Minimum success % · 5–10 runs", 0],
        degradation: ["Post-deploy increase %", 0],
      }).map(([key, [label, n]]) => (
        <Field
          key={key}
          name={key}
          label={label}
          type="number"
          min={key === "failures" ? 1 : 0}
          defaultValue={p?.policy[key] ?? n}
          required
        />
      ))}
      <p className="text-sm text-muted">
        Set optional thresholds to zero to disable. Choose up to five of each resource.
      </p>
      {[
        ["servers", servers],
        ["monitors", monitors],
      ].map(([key, items]) => (
        <fieldset key={key} className="grid max-h-40 gap-2 overflow-auto">
          <legend>Related {key}</legend>
          {items?.map((x) => (
            <label key={x.id}>
              <input type="checkbox" name={key} value={x.id} defaultChecked={p?.[key].includes(x.id)} />{" "}
              {x.name}
            </label>
          ))}
        </fieldset>
      ))}
      <label>
        <input name="email" type="checkbox" defaultChecked={p?.policy.emailEnabled} /> Email incident changes
      </label>
    </div>
  );
}
function Connect({ resources, accounts, ready, refresh }) {
  const [provider, set] = useState("github");
  const [auth, login] = useState(null),
    [projects, show] = useState([]),
    [workflows, flows] = useState([]);
  const [project, pick] = useState(null);
  const request = useData(null);
  const aws = provider.startsWith("code");
  function choose(p) {
    pick(p);
    flows([]);
    if (p && provider === "github") request.act("post", path + "/discover", { ...auth, remote: p.id }, flows);
  }
  return (
    <details
      className="panel p-5"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          login(null);
          show([]);
          pick(null);
        }
      }}
    >
      <summary className="cursor-pointer font-semibold text-brand">Connect a project</summary>
      <div className="mt-4 grid gap-4">
        <Select
          label="Provider"
          options={kinds}
          value={provider}
          change={(s) => {
            set(s);
            show([]);
            pick(null);
            login(null);
          }}
        />
        {!aws && !ready ? (
          <p>Configure the server-side integration key to enable token connections.</p>
        ) : aws && !accounts.length ? (
          <Link href="/costs">Connect AWS in Cloud Costs first →</Link>
        ) : (
          <form
            key={provider}
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const input = { provider, ...Object.fromEntries(new FormData(e.currentTarget)) };
              e.currentTarget.reset();
              pick(null);
              show([]);
              login(null);
              request.act("post", path + "/discover", input, (data) => {
                login(input);
                show(data);
              });
            }}
          >
            {aws ? (
              <label className="field">
                AWS account
                <select name="account">
                  {accounts.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.account} · {a.region}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <Field
                  name="token"
                  type="password"
                  required
                  autoComplete="off"
                  label={
                    provider === "github"
                      ? "GitHub App user token or fine-grained token · Actions read"
                      : "Scoped " + provider + " API token"
                  }
                />
                {provider === "vercel" && <Field name="team" label="Team ID (optional)" />}
              </>
            )}
            <button disabled={request.busy} className={button}>
              Discover projects
            </button>
          </form>
        )}
        {auth &&
          (projects.length ? (
            <Select
              label="Project"
              options={[["", "Choose a project"], ...projects.map((p) => [p.id, p.name])]}
              value={project?.id || ""}
              change={(id) => choose(projects.find((p) => p.id === id))}
            />
          ) : (
            <p>No authorized projects found.</p>
          ))}
        {project && (
          <form
            key={project.id}
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const input = {
                ...auth,
                remote: project.id,
                workflow: f.get("workflow") || "",
                branch: f.get("branch") || "",
                ...policy(f),
                hook: f.get("hook") || undefined,
              };
              request.act("post", path, input, () => {
                pick(null);
                login(null);
                show([]);
                refresh();
              });
            }}
          >
            {provider === "github" && (
              <>
                <Field name="branch" label="Branch · clear for all" defaultValue={project.branch} />
                <label className="field">
                  Workflow
                  <select name="workflow">
                    <option value="">All workflows</option>
                    {workflows.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Field
                  label="Optional unique webhook secret · 32+ characters"
                  name="hook"
                  type="password"
                  minLength={32}
                  autoComplete="off"
                />
              </>
            )}
            <Options {...resources} />
            <button disabled={request.busy} className="action action-primary">
              Connect and monitor
            </button>
          </form>
        )}
        {request.feedback}
      </div>
    </details>
  );
}

export default function Deployments() {
  const [project, filter] = useState(""),
    [before, older] = useState("");
  const result = useData(
    path + "?" + new URLSearchParams({ ...(project && { project }), ...(before && { before }) }),
    60000,
  );
  const accounts = useData("/costs", 0, false),
    servers = useData("/servers", 0, false),
    monitors = useData("/monitors", 0, false);
  const resources = { servers: servers.data?.servers, monitors: monitors.data?.monitors };
  const { projects = [], runs = [], ready, webhookBase } = result.data || {};
  const [filters, set] = useState({});
  const shown = runs
    .map((r) => ({
      ...r,
      ...projects.filter((p) => p._id === r.project).map((p) => ({ name: p.name, provider: p.provider }))[0],
    }))
    .filter((r) =>
      Object.entries(filters).every(
        ([k, v]) =>
          !v ||
          (k === "from" ? r.start.slice(0, 10) >= v : k === "to" ? r.start.slice(0, 10) <= v : r[k] === v),
      ),
    );
  const builds = shown.filter((r) => r.kind === "build"),
    timed = builds.filter((r) => r.duration != null);
  const releases = shown.filter(
    (r) => r.kind === "deployment" && ["successful", "failed"].includes(r.status),
  );
  const successes = (rows) => rows.filter((r) => r.status === "successful").length;
  return (
    <Page
      title="Deployments"
      subtitle="Read-only delivery history. Build success alone does not confirm deployment."
    >
      {result.feedback}
      {servers.feedback}
      {monitors.feedback}
      {accounts.feedback}
      <Connect
        resources={resources}
        accounts={accounts.data?.accounts?.filter((a) => a.enabled) || []}
        ready={ready}
        refresh={result.reload}
      />
      {projects.map((p) => (
        <details id={p._id} className="panel p-4" key={p._id}>
          <summary className="cursor-pointer">
            <Pin resource={"project:" + p._id} label={p.name} />
            {p.name} · {p.provider} · {p.error || "Last sync " + date(p.synced)}
          </summary>
          <div className="mt-4 grid gap-4">
            {p.hasHook && webhookBase && (
              <p>
                GitHub workflow runs · JSON · {webhookBase}/webhooks/github/{p._id}
              </p>
            )}
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                result.act("put", path + "/" + p._id, policy(new FormData(e.currentTarget)));
              }}
            >
              <Options {...resources} project={p} />
              <button className={button}>Save links and thresholds</button>
            </form>
            {!p.provider.startsWith("code") && (
              <details>
                <summary className="cursor-pointer text-brand">Replace credentials</summary>
                <form
                  className="mt-3 grid gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    e.currentTarget.reset();
                    result.act("put", path + "/" + p._id + "/credentials", {
                      token: f.get("token"),
                      hook: f.get("hook") || undefined,
                    });
                  }}
                >
                  <Field
                    name="token"
                    label="New authorized token"
                    type="password"
                    autoComplete="off"
                    required
                  />
                  {p.provider === "github" && (
                    <Field
                      name="hook"
                      label="New webhook secret · blank keeps existing"
                      type="password"
                      minLength={32}
                      autoComplete="off"
                    />
                  )}
                  <button disabled={result.busy} className={button}>
                    Verify and replace
                  </button>
                </form>
              </details>
            )}
            <button
              disabled={result.busy}
              className={button}
              onClick={() => result.act("post", path + "/" + p._id + "/sync")}
            >
              Sync now
            </button>
            <button
              className="text-danger"
              onClick={() =>
                confirm("Remove this connection and its run history?") &&
                result.act("delete", path + "/" + p._id)
              }
            >
              Disconnect
            </button>
          </div>
        </details>
      ))}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Select
          label="Project"
          value={project}
          options={[["", "All"], ...projects.map((p) => [p._id, p.name + " " + p.branch])]}
          change={(v) => {
            filter(v);
            older("");
          }}
        />
        {["provider", "status", "branch", "environment"].map((k) => (
          <Select
            key={k}
            label={k}
            value={filters[k] || ""}
            change={(v) => set({ ...filters, [k]: v })}
            options={[
              ["", "All"],
              ...new Set((k === "provider" ? kinds : runs.map((r) => r[k])).filter(Boolean)),
            ]}
          />
        ))}
        {["from", "to"].map((k) => (
          <Field
            key={k}
            label={k + " UTC"}
            type="date"
            onChange={(e) => set({ ...filters, [k]: e.target.value })}
          />
        ))}
      </div>
      <p className="text-sm text-muted">Totals for the visible batch · up to 200 runs</p>
      <Cards
        values={{
          Projects: projects.length,
          Runs: shown.length,
          "Successful builds": successes(builds),
          "Failed builds": builds.filter((r) => r.status === "failed").length,
          Running: shown.filter((r) => r.status === "running").length,
          "Deployment success": releases.length
            ? fmt((100 * successes(releases)) / releases.length) + "%"
            : "—",
          "Average build": timed.length
            ? fmt(timed.reduce((a, b) => a + b.duration, 0) / timed.length) + "s"
            : "—",
          "Latest deployment": date(releases[0]?.end),
        }}
      />
      <Export
        name="filtered-runs"
        headers={["Type", "Status", "Started UTC", "Ended UTC", "Duration seconds"]}
        rows={shown.map((r) => [r.kind, r.status, r.start, r.end, r.duration])}
      />
      <Table
        head={[
          "Project",
          "Provider",
          "Kind",
          "Branch",
          "Commit",
          "Environment",
          "Status",
          "Seconds",
          "Started",
          "Details",
        ]}
        rows={shown.map((r) => [
          r.name,
          r.provider,
          r.kind,
          r.branch,
          r.sha?.slice(0, 9),
          r.environment,
          r.status,
          fmt(r.duration),
          date(r.start),
          <Link key={r._id} className="text-brand" href={"/deployments/" + r._id}>
            View →
          </Link>,
        ])}
      />
      {runs.length === 200 && (
        <button className={button} onClick={() => older(runs.at(-1).start)}>
          Older runs
        </button>
      )}
      {before && (
        <button className={button} onClick={() => older("")}>
          Latest runs
        </button>
      )}
    </Page>
  );
}
