"use client";

import { useState } from "react";
import { useData, Page, Cards, Select, Plot, fmt, date, button } from "@/components/insights/Shared";
import Link from "next/link";

const path = "/infrastructure-health";
export default function Health() {
  const [page, go] = useState(1),
    [minutes, set] = useState("15");
  const result = useData(path + "?page=" + page + "&window=" + minutes);
  const rows = result.data?.records || [];
  const scored = rows.filter((s) => s.score != null);
  const average = scored.length ? Math.round(scored.reduce((n, s) => n + s.score, 0) / scored.length) : null;
  function advice(items, scope) {
    return items.map((item) => {
      const key = scope + ":" + item.key;
      if (result.data.hidden.includes(key)) return null;
      return (
        <article className="rounded-xl border border-line p-4" key={key}>
          <h3 className={item.severity === "Critical" ? "text-danger" : "text-warning"}>
            {item.severity} · {item.key}
          </h3>
          <p className="my-2 text-sm text-muted">
            {item.evidence} · Observations alone cannot establish a cause.
          </p>
          <p>{item.action}</p>
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-brand">
            <Link href={item.href}>Review →</Link>
            <button disabled={result.busy} onClick={() => result.act("post", path + "/acknowledge", { key })}>
              Acknowledge for 7 days
            </button>
          </div>
        </article>
      );
    });
  }
  return (
    <Page
      title="Infrastructure Health"
      subtitle="Explainable resource and availability scores from recent telemetry."
    >
      <div className="flex items-end gap-4">
        <Select
          label="Analysis window"
          options={[
            ["15", "15 minutes"],
            ["60", "1 hour"],
            ["1440", "24 hours"],
            ["10080", "7 days"],
          ]}
          value={minutes}
          change={set}
        />
        <button className={button} onClick={result.reload}>
          Analyze again
        </button>
      </div>
      {result.feedback}
      {result.data && (
        <>
          <Cards
            values={{
              "Mean · scored on page": average,
              Scored: scored.length + " / " + rows.length,
              Offline: rows.filter((s) => s.state === "Offline").length,
              "Last analysis": date(result.data.now),
            }}
          />
          <details className="panel p-4">
            <summary className="text-brand cursor-pointer">How scoring works · version 1</summary>
            <p>
              CPU 20, memory 25, disk 20, minute coverage 25, optional containers 10. Missing Docker weight is
              redistributed. Utilization above 60% (disk 70%) and sustained pressure reduce the score. Five
              observed minutes and 60% coverage are required. Incidents are shown separately. Unscored hosts
              are excluded from the mean.
            </p>
          </details>
          {advice(result.data.global, "account")}
          {!rows.length && (
            <Link href="/servers" className="text-brand">
              Register a server to start collecting health data →
            </Link>
          )}
          {rows.map((s) => (
            <section key={s.serverId} className="panel grid min-w-0 gap-4 p-5">
              <header className="flex items-center gap-4">
                <div
                  className="grid size-20 shrink-0 place-items-center rounded-full"
                  style={{
                    background:
                      "conic-gradient(" +
                      (s.score < 60 ? "var(--color-danger)" : "var(--color-success)") +
                      " " +
                      (s.score ?? 0) +
                      "%, var(--color-line) 0)",
                  }}
                >
                  <span className="grid size-16 place-items-center rounded-full bg-surface text-2xl font-bold">
                    {s.score ?? "—"}
                  </span>
                </div>
                <div>
                  <h2 className="text-xl font-semibold">
                    <Link href={"/servers/" + s.serverId}>{s.name} ↗</Link>
                  </h2>
                  <p>
                    {s.state} · Last seen {date(s.lastSeenAt)}
                  </p>
                </div>
              </header>
              {s.categories && (
                <Cards
                  values={Object.fromEntries(
                    Object.entries(s.categories).map(([k, v]) => [
                      k + " health",
                      v == null ? (
                        "—"
                      ) : (
                        <>
                          <span>{v} / 100</span>
                          <div className="usage-meter" aria-hidden>
                            <span style={{ width: v + "%" }} />
                          </div>
                        </>
                      ),
                    ]),
                  )}
                />
              )}
              {s.incidents.map((i) => (
                <Link className="text-warning" key={i._id} href={"/incidents#" + i._id}>
                  {i.title} · {i.detail}
                </Link>
              ))}
              {advice(s.advice, s.serverId)}
              {s.trend.length > 0 && (
                <Plot
                  title="Host health · hourly, last 24 hours, excluding Docker"
                  data={s.trend}
                  range="24h"
                  fields={{ score: "Score" }}
                />
              )}
              <p className="text-muted">
                {s.prediction
                  ? fmt(s.prediction.growth / 1e9) +
                    " GB/day over " +
                    s.prediction.span +
                    " days · " +
                    fmt(s.prediction.free / 1e9) +
                    " GB free · approximately " +
                    s.prediction.days +
                    " days left if growth continues."
                  : "Capacity estimate unavailable. Requires five stable days of byte readings."}
              </p>
              <div className="flex flex-wrap gap-4 text-brand">
                <Link href={"/servers/" + s.serverId}>Metrics →</Link>
                <Link href={"/docker?server=" + s.serverId}>Containers →</Link>
                <Link href="/deployments">Deployments →</Link>
              </div>
            </section>
          ))}
          <div className="flex gap-3">
            <button className={button} disabled={page === 1} onClick={() => go(page - 1)}>
              Previous
            </button>
            <button className={button} disabled={!result.data.more} onClick={() => go(page + 1)}>
              Next servers
            </button>
          </div>
        </>
      )}
    </Page>
  );
}
