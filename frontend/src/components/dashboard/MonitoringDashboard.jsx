"use client";

import { Radio, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import MetricChart from "@/components/charts/MetricChart";
import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";
import OverviewCards from "@/components/dashboard/OverviewCards";
import { useMetricChart } from "@/hooks/useMetricChart";
import { formatByteRate, formatDuration, formatMetricTime, formatPercent } from "@/utils/metricFormat";
import { buildChartSeries } from "@/utils/metricSeries";

const ranges = [
  { key: "1h", label: "1 hour" },
  { key: "6h", label: "6 hours" },
  { key: "24h", label: "24 hours" },
  { key: "7d", label: "7 days" },
];

const chartDefinitions = [
  {
    title: "CPU utilization",
    series: [{ key: "cpuUsage", label: "CPU", color: "#5eead4" }],
    formatValue: formatPercent,
    percentage: true,
  },
  {
    title: "Memory utilization",
    series: [{ key: "memoryUsage", label: "Memory", color: "#7dd3fc" }],
    formatValue: formatPercent,
    percentage: true,
  },
  {
    title: "Disk utilization",
    series: [{ key: "diskUsage", label: "Disk", color: "#fcd34d" }],
    formatValue: formatPercent,
    percentage: true,
  },
  {
    title: "System uptime",
    series: [{ key: "uptimeSeconds", label: "Uptime", color: "#c4b5fd" }],
    formatValue: formatDuration,
  },
  {
    title: "Network throughput",
    series: [
      { key: "receiveRate", label: "Received", color: "#5eead4" },
      { key: "transmitRate", label: "Sent", color: "#93c5fd" },
    ],
    formatValue: formatByteRate,
    emptyMessage: "Throughput appears after two consecutive intervals report network counters.",
    wide: true,
  },
];

const statusLabel = {
  connecting: "Connecting",
  live: "Live",
  reconnecting: "Reconnecting",
  expired: "Session expired",
};

function LiveStatus({ status }) {
  const style = status === "live" ? "text-teal-300 bg-teal-300/10" : "text-slate-300 bg-white/5";
  return (
    <div role="status" className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium ${style}`}>
      <Radio size={15} aria-hidden="true" />
      {statusLabel[status]}
      {status === "expired" && <Link href="/login" className="underline">Sign in</Link>}
    </div>
  );
}

export default function MonitoringDashboard({ serverId }) {
  const [range, setRange] = useState("1h");
  const { status, connectionCount, readingsByServer } = useDashboardSocket();
  const live = readingsByServer[serverId];
  const { data, error, refresh } = useMetricChart(serverId, range, connectionCount, live?.count ?? 0);
  const latest = live && (!data?.latest || live.latest.timestamp >= data.latest.timestamp) ? live.latest : data?.latest;
  const chartSeries = useMemo(() => data ? buildChartSeries(data) : [], [data]);

  return (
    <section aria-labelledby="telemetry-heading" className="grid min-w-0 gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="telemetry-heading" className="text-2xl font-semibold tracking-tight">Telemetry</h2>
          <p className="mt-1 text-sm text-slate-400">
            {latest ? <>Latest sample <time dateTime={latest.timestamp}>{formatMetricTime(latest.timestamp)}</time></> : "Awaiting the latest sample"}
          </p>
        </div>
        <LiveStatus status={status} />
      </div>
      <OverviewCards reading={latest} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-lg font-semibold">Metric history</h3>
          {data && <span className="text-sm text-slate-400">{data.bucketMinutes}-minute intervals</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <div role="group" aria-label="History range" className="inline-flex flex-wrap gap-1 rounded-lg border border-white/10 bg-slate-950/65 p-1">
            {ranges.map(({ key, label }) => (
              <button
                key={key} type="button" aria-pressed={range === key} onClick={() => setRange(key)}
                className="rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-300 hover:bg-white/10 aria-pressed:bg-teal-300/15 aria-pressed:text-teal-200 focus-visible:outline-2 focus-visible:outline-teal-300"
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" aria-label="Refresh metric history" title="Refresh metric history" onClick={refresh} className="action action-secondary px-3">
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-lg border border-rose-300/20 px-4 py-3 text-sm text-rose-200">{error}</p>}
      {data ? (
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          {chartDefinitions.map(({ title, ...chart }) => (
            <MetricChart key={title} title={title} data={chartSeries} range={range} {...chart} />
          ))}
        </div>
      ) : !error && <p role="status" className="panel p-5 text-slate-300">Loading metric history…</p>}
    </section>
  );
}
