"use client";

import {
  ReferenceLine,
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Maximize2 } from "lucide-react";
import { Dialog, Export, useWorkspace } from "../workspace/UI";
import { formatTime } from "../workspace/preferences.mjs";
import { summarize } from "./stats.mjs";
import { useId, useMemo, useState } from "react";

const tooltipStyle = {
  background: "var(--color-surface)",
  border: "1px solid var(--color-line)",
  borderRadius: "0.55rem",
};

export default function MetricChart(props) {
  const [expanded, expand] = useState(false),
    [hidden, hide] = useState([]);
  const { title, range, onRange } = props;
  const body = { ...props, hidden, hide, expand };
  return (
    <>
      <Plot {...body} />
      {expanded && (
        <Dialog wide title={title} close={() => expand(false)}>
          {onRange && (
            <label>
              Time window{" "}
              <select
                aria-label="Time window"
                className="cp-select"
                value={range}
                onChange={(e) => onRange(e.target.value)}
              >
                {["1h", "6h", "24h", "7d"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          <Plot {...body} full />
        </Dialog>
      )}
    </>
  );
}
function Plot({
  loading,
  markers = [],
  thresholds = [],
  hidden,
  hide,
  expand,
  full,
  title,
  data,
  range,
  series: all,
  formatValue,
  percentage,
  wide,
  emptyMessage,
}) {
  const { prefs } = useWorkspace();
  const series = useMemo(
    () =>
      all
        .map((s, i) => ({
          ...s,
          color:
            {
              cpuUsage: "var(--purple)",
              memoryUsage: "var(--color-brand)",
              diskUsage: "var(--color-warning)",
            }[s.key] ||
            ["var(--color-accent)", "var(--color-brand)", "var(--purple)"][i] ||
            s.color,
        }))
        .filter((s) => !hidden.includes(s.key)),
    [all, hidden],
  );
  const stats = useMemo(() => series.map((s) => summarize(data, s.key)), [data, series]);
  const marked = markers.filter(
    (m) => Date.parse(m.end) >= data[0]?.time && Date.parse(m.end) <= data.at(-1)?.time,
  );
  const tick = useMemo(
    () =>
      new Intl.DateTimeFormat("en", {
        ...(range === "7d" || range === "Reported period"
          ? { month: "short", day: "numeric" }
          : { hour: "2-digit", minute: "2-digit", hourCycle: prefs.clock === "12h" ? "h12" : "h23" }),
        timeZone: prefs.zone === "UTC" ? "UTC" : undefined,
      }),
    [prefs.clock, prefs.zone, range],
  );
  const gradient = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const readings = stats.map((s) => s?.count || 0);
  const hasData = readings.some(Boolean);

  return (
    <section className={`panel min-w-0 px-4 py-5 sm:px-5 ${wide ? "lg:col-span-2" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{full ? "History" : title}</h3>
        <div className="cp-tools">
          <small className="text-muted">
            {range} · {prefs.zone}
          </small>
          <Export
            name={title}
            headers={["Time UTC", ...series.map((s) => s.key)]}
            enabled={hasData}
            getRows={() => data.map((p) => [new Date(p.time).toISOString(), ...series.map((s) => p[s.key])])}
          />
          {!full && (
            <button
              type="button"
              aria-label={"Expand " + title}
              className="cp-icon"
              onClick={() => expand(true)}
            >
              <Maximize2 size={15} />
            </button>
          )}
        </div>
      </div>
      <div className="cp-tools text-xs text-muted min-h-5">
        {thresholds.map((t) => (
          <span className="text-danger" key={t.id}>
            {t.name} ≥ {t.threshold}%
          </span>
        ))}
        {marked.length > 0 && (
          <details>
            <summary className="cursor-pointer">{marked.length} events</summary>
            {marked.map((m) => (
              <p key={m._id}>
                {formatTime(m.end, prefs)} · {m.label || "Deployment"}
              </p>
            ))}
          </details>
        )}
        {all.length > 1 && (
          <ul aria-label="Chart legend" className="flex flex-wrap gap-4 text-sm text-muted">
            {all.map(({ key, label }) => (
              <li key={key} className="flex items-center gap-2">
                <button
                  className="min-h-11 py-2"
                  aria-pressed={!hidden.includes(key)}
                  disabled={series.length === 1 && !hidden.includes(key)}
                  style={{
                    color: series.find((s) => s.key === key)?.color,
                    textDecoration: hidden.includes(key) ? "line-through" : "none",
                  }}
                  onClick={() =>
                    hide(hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key])
                  }
                >
                  ━ {label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {hasData ? (
        <div
          className="mt-4 min-w-0"
          role="group"
          style={{ height: full ? "clamp(190px, 52dvh, 900px)" : 185 }}
          aria-label={`${title} history`}
        >
          <ResponsiveContainer width="100%" height="100%" debounce={48} minWidth={0}>
            <AreaChart data={data} accessibilityLayer margin={{ top: 8, right: 12, left: 0, bottom: 3 }}>
              <defs>
                {series.map(({ key, color }) => (
                  <linearGradient key={key} id={`${gradient}-${key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                    <stop offset="100%" stopColor={color} stopOpacity={0.015} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="3 5" />
              <XAxis
                dataKey="time"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(value) => tick.format(value)}
                tick={{ fill: "var(--color-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={16}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={percentage ? [0, 100] : [0, "auto"]}
                ticks={percentage ? [0, 25, 50, 75, 100] : undefined}
                width={percentage ? 45 : 80}
                tickFormatter={formatValue}
                tick={{ fill: "var(--color-muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              {thresholds.map((t) => (
                <ReferenceLine
                  key={t.id}
                  y={t.threshold}
                  stroke="var(--color-danger)"
                  strokeDasharray="5 4"
                />
              ))}
              {marked.map((m) => (
                <ReferenceLine
                  key={m._id}
                  x={Date.parse(m.end)}
                  stroke={m.color || "var(--color-warning)"}
                  strokeDasharray="4 3"
                />
              ))}
              <Tooltip
                isAnimationActive={false}
                labelFormatter={(value) => formatTime(value, prefs)}
                formatter={formatValue}
                contentStyle={tooltipStyle}
                wrapperStyle={{ maxWidth: "100%", whiteSpace: "normal", pointerEvents: "none" }}
                labelStyle={{ color: "var(--color-ink)" }}
                cursor={{ stroke: "#8894b4", strokeDasharray: "3 3" }}
              />
              {series.map(({ key, label, color }, seriesIndex) => (
                <Area
                  key={key}
                  name={label}
                  dataKey={key}
                  type="linear"
                  stroke={color}
                  strokeWidth={2}
                  fill={`url(#${gradient}-${key})`}
                  dot={({ cx, cy, index }) => {
                    const isolated = data[index - 1]?.[key] == null && data[index + 1]?.[key] == null;
                    return cx != null && cy != null && (isolated || readings[seriesIndex] <= 2) ? (
                      <circle cx={cx} cy={cy} r={3} fill={color} />
                    ) : null;
                  }}
                  activeDot={{ r: 4, fill: color }}
                  isAnimationActive={false}
                  connectNulls={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4 grid min-h-[185px] place-items-center rounded-lg border border-dashed border-line bg-canvas/65 px-4 text-center text-sm text-muted">
          {loading ? <span role="status">Loading history…</span> : emptyMessage || "No readings in this time range."}
        </div>
      )}
      {stats.map(
        (s, i) =>
          s && (
            <div
              className="cp-tools justify-between border-t border-line pt-3 text-xs text-muted"
              key={series[i].key}
            >
              <strong style={{ color: series[i].color }}>
                {series[i].label} · {s.count} points
              </strong>
              {[
                ["Min", s.min],
                ["Avg", s.avg],
                ["Max", s.max],
                ["Last", s.last],
              ].map(([label, v]) => (
                <span key={label}>
                  {label} <b className="text-ink">{formatValue(v)}</b>
                </span>
              ))}
            </div>
          ),
      )}
    </section>
  );
}
