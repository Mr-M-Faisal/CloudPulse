"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "../workspace/UI";
import { api, apiErrorMessage } from "@/lib/axios";
import { formatPercent } from "@/utils/metricFormat";

const MetricChart = dynamic(() => import("@/components/charts/MetricChart"), {
  loading: () => <Skeleton large label="Loading EC2 chart" />,
});
const series = [{ key: "cpuUsage", label: "EC2 CPU", color: "var(--chart-cpu)" }];

export default function CloudWatchPanel({ serverId }) {
  const [points, setPoints] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.get(`/servers/${encodeURIComponent(serverId)}/cloudwatch`, { params: { range: "6h" } });
      setPoints(data.points.map(({ timestamp, cpuUsage }) => ({ time: Date.parse(timestamp), cpuUsage })));
    } catch (error) {
      setError(apiErrorMessage(error, "Could not load CloudWatch data."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">AWS CloudWatch</h2>
        <button type="button" className="action action-secondary" disabled={busy} onClick={load}>
          {busy ? "Loading…" : points ? "Refresh CloudWatch" : "Load last 6 hours"}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {points && <MetricChart title="EC2 CPU utilization" data={points} range="6h" series={series} formatValue={formatPercent} percentage />}
    </section>
  );
}
