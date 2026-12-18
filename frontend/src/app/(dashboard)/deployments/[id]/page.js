"use client";

import { useWorkspace } from "@/components/workspace/UI";
import { useEffect, useState } from "react";
import { useData, Page, Cards, Table, Select, fmt, date } from "@/components/insights/Shared";
import Link from "next/link";
import { useParams } from "next/navigation";

export default function Details() {
  const { id } = useParams(),
    [minutes, set] = useState("15");
  const { data, feedback } = useData("/deployments/runs/" + id + "?minutes=" + minutes);
  const r = data?.run;
  const { setDetail } = useWorkspace();
  useEffect(() => {
    if (data) setDetail({ path: "/deployments/" + id, name: data.project.name });
    return () => setDetail(null);
  }, [data, id, setDetail]);
  return (
    <Page title={data?.project.name || "Run details"} subtitle="Timeline and resource comparison">
      <Link href="/deployments" className="text-brand">
        ← Deployments
      </Link>
      {feedback}
      {r && (
        <>
          <Cards
            values={{
              [r.kind]: r.raw,
              Start: date(r.start),
              Completion: date(r.end),
              Seconds: fmt(r.duration),
            }}
          />
          <p>
            {r.branch} · {r.sha} · {r.message}
          </p>
          <p>
            {r.environment} · {r.trigger} · {r.external}
          </p>
          <a href={r.url} target="_blank" rel="noreferrer" className="text-brand">
            Review provider details ↗
          </a>
          <Select
            label="Minutes before and after completion"
            value={minutes}
            change={set}
            options={["5", "15", "30", "60"]}
          />
          <p>
            {data.overlap ? "Other releases overlap this window. " : ""}Correlation only. Averages require
            three samples per side. Build comparisons use completion time.
          </p>
          <Table
            head={["Resource", "Metric", "Before", "After", "Change %", "Samples"]}
            rows={data.rows.map((d) => [
              d.resource,
              d.field,
              fmt(d.before),
              fmt(d.after),
              fmt(d.change),
              d.counts.join(" / "),
            ])}
          />
        </>
      )}
    </Page>
  );
}
