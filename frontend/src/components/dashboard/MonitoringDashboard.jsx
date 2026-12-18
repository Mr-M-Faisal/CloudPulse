"use client";

import { Stamp, Skeleton, useWorkspace } from "../workspace/UI";
import { useResource, useIncidents } from "../workspace/resources";
import { Scan, Radio, RefreshCw } from "lucide-react";
import Link from "next/link";
import { memo, useMemo, useState, useEffect } from "react";
import dynamic from "next/dynamic";

import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";
import OverviewCards from "@/components/dashboard/OverviewCards";
import { useMetricChart } from "@/hooks/useMetricChart";
import { formatByteRate, formatDuration, formatPercent } from "@/utils/metricFormat";
import { buildChartSeries } from "@/utils/metricSeries";

const MetricChart = dynamic(() => import("@/components/charts/MetricChart"), {
  loading: () => <Skeleton large label="Loading chart" />,
});

const ranges = [
  { key: "1h", label: "1 hour" },
  { key: "6h", label: "6 hours" },
  { key: "24h", label: "24 hours" },
  { key: "7d", label: "7 days" },
];

const chartDefinitions = [
  {
    title: "CPU utilization",
    series: [{ key: "cpuUsage", label: "CPU", color: "var(--chart-cpu)" }],
    formatValue: formatPercent,
    percentage: true,
  },
  {
    title: "Memory utilization",
    series: [{ key: "memoryUsage", label: "Memory", color: "var(--chart-memory)" }],
    formatValue: formatPercent,
    percentage: true,
  },
  {
    title: "Disk utilization",
    series: [{ key: "diskUsage", label: "Disk", color: "var(--chart-disk)" }],
    formatValue: formatPercent,
    percentage: true,
  },
  {
    title: "System uptime",
    series: [{ key: "uptimeSeconds", label: "Uptime", color: "var(--chart-uptime)" }],
    formatValue: formatDuration,
  },
  {
    title: "Network throughput",
    series: [
      { key: "receiveRate", label: "Received", color: "var(--chart-received)" },
      { key: "transmitRate", label: "Sent", color: "var(--chart-sent)" },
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
  const style = status === "live" ? "text-success bg-success/10" : "text-muted bg-canvas";
  return (
    <div
      role="status"
      className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium ${style}`}
    >
      <Radio size={15} aria-hidden="true" />
      {statusLabel[status]}
      {status === "expired" && (
        <Link href="/login" className="underline">
          Sign in
        </Link>
      )}
    </div>
  );
}

export default function MonitoringDashboard({ serverId, serverStatus, children }) {
  const { prefs, focus, tick, save } = useWorkspace();
  const [custom, setRange] = useState(),
    range = custom || prefs.range;
  const rules = useResource("/alerts").data?.alerts;
  const events = useIncidents().data?.incidents;
  const [now, clock] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => clock(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  const { status, connectionCount, readingsByServer } = useDashboardSocket();
  const live = readingsByServer[serverId];
  const { data, error, refresh } = useMetricChart(
    serverId,
    range,
    connectionCount,
    (live?.count ?? 0) + tick,
  );
  const latest =
    live && (!data?.latest || live.latest.timestamp >= data.latest.timestamp) ? live.latest : data?.latest;
  const chartSeries = useMemo(() => (data ? buildChartSeries(data) : []), [data]);

  const stale = serverStatus !== "online" || (now > 0 && now - Date.parse(latest?.timestamp) > 180000);
  const markers = useMemo(
    () =>
      prefs.annotations
        ? [
            ...(data?.markers || []),
            ...(events || [])
              .filter((i) => i.serverId === serverId)
              .flatMap((i) =>
                [
                  ["Opened", i.openedAt, "var(--color-danger)"],
                  ["Resolved", i.resolvedAt, "var(--color-success)"],
                ]
                  .filter(([, t]) => t)
                  .map(([event, end, color]) => ({
                    _id: i.id + event,
                    end,
                    color,
                    label: event + " · " + i.title,
                  })),
              ),
          ]
        : [],
    [prefs.annotations, data, events, serverId],
  );
  return (
    <section aria-labelledby="telemetry-heading" className="grid min-w-0 gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="telemetry-heading" className="text-2xl font-semibold tracking-tight">
            Telemetry
          </h2>
          <p className="mt-1 text-sm text-muted">
            {latest ? (
              <>
                Latest sample <Stamp value={latest.timestamp} />
              </>
            ) : (
              "Awaiting the latest sample"
            )}
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {children}
          {latest ? (
            stale ? (
              <span className="text-warning">
                Historical · {serverStatus === "online" ? "stale" : serverStatus}
              </span>
            ) : (
              <LiveStatus status={status} />
            )
          ) : (
            <span className="text-sm text-muted">Waiting for readings</span>
          )}
        </div>
      </div>
      <OverviewCards reading={latest} history={chartSeries} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-lg font-semibold">Metric history</h3>
          {data && (
            <span className="text-sm text-muted">
              {data.bucketMinutes}-minute intervals · {prefs.zone} · Statistics by interval
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <div
            role="group"
            aria-label="History range"
            className="cp-history-range inline-flex flex-wrap gap-1 rounded-lg border border-line bg-canvas p-1"
          >
            {ranges.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={range === key}
                onClick={() => setRange(key)}
                className="min-h-11 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted hover:bg-canvas aria-pressed:bg-brand/10 aria-pressed:text-brand focus-visible:outline-2 focus-visible:outline-accent"
              >
                {label}
              </button>
            ))}
          </div>
          <button
            className="cp-icon"
            aria-label="Focus mode"
            title="Focus mode"
            onClick={() => {
              focus(true);
              if (document.fullscreenEnabled && !document.fullscreenElement)
                document.documentElement.requestFullscreen().catch(() => {});
            }}
          >
            <Scan size={16} />
          </button>
          <button
            className="action action-secondary"
            aria-pressed={prefs.annotations}
            onClick={() => save({ annotations: !prefs.annotations })}
          >
            Events {prefs.annotations ? "on" : "off"}
          </button>
          <button
            type="button"
            aria-label="Refresh metric history"
            title="Refresh metric history"
            onClick={refresh}
            className="action action-secondary px-3"
          >
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-danger/20 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      {data && !latest && !data.points?.length ? (
        <p className="panel p-5 text-muted">History appears after the agent reports its first reading.</p>
      ) : (
        <HistoryGrid
          {...{ markers, rules, serverId, setRange, chartSeries, range, error }}
          loading={!data && !error}
          units={prefs.units}
        />
      )}
    </section>
  );
}

// Keep expensive SVG work independent of the freshness clock and other hosts' events.
const HistoryGrid = memo(function HistoryGrid({
  markers,
  rules,
  serverId,
  setRange,
  chartSeries,
  range,
  error,
  loading,
  units,
}) {
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {chartDefinitions.map(({ title, ...chart }) => (
        <MetricChart
          markers={markers}
          loading={loading}
          thresholds={(rules || []).filter(
            (r) => r.enabled && r.serverId === serverId && chart.series.some((s) => s.key === r.metric),
          )}
          onRange={setRange}
          key={title}
          title={title}
          data={chartSeries}
          range={range}
          {...chart}
          emptyMessage={error || chart.emptyMessage}
          formatValue={
            chart.formatValue === formatByteRate && units === "decimal"
              ? (v) =>
                  v >= 1e6
                    ? (v / 1e6).toFixed(1) + " MB/s"
                    : v >= 1e3
                      ? (v / 1e3).toFixed(1) + " kB/s"
                      : v.toFixed(1) + " B/s"
              : chart.formatValue
          }
        />
      ))}
    </div>
  );
});
