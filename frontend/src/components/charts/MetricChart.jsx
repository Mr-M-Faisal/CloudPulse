"use client";

import {
  ReferenceLine, Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { useId } from "react";
import { formatChartTick, formatMetricTime } from "@/utils/metricFormat";

const tooltipStyle = {
  background: "var(--color-surface)",
  border: "1px solid var(--color-line)",
  borderRadius: "0.55rem",
};

export default function MetricChart({ markers=[], title, data, range, series, formatValue, percentage, wide, emptyMessage }) {
  const gradient = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const readings = series.map(({ key }) => data.filter((point) => point[key] != null).length);
  const hasData = readings.some(Boolean);

  return (
    <section className={`panel min-w-0 px-4 py-5 sm:px-5 ${wide ? "lg:col-span-2" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        {series.length > 1 && (
          <ul aria-label="Chart legend" className="flex flex-wrap gap-4 text-sm text-muted">
            {series.map(({ key, label, color }) => (
              <li key={key} className="flex items-center gap-2">
                <span aria-hidden="true" className="h-0.5 w-4 rounded" style={{ background: color }} />
                {label}
              </li>
            ))}
          </ul>
        )}
      </div>
      {hasData ? (
        <div className="mt-4 h-52 min-w-0" aria-label={`${title} history`}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 208 }}>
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
                dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]}
                tickFormatter={(value) => formatChartTick(value, range)}
                tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={30}
              />
              <YAxis
                domain={percentage ? [0, 100] : [0, "auto"]}
                ticks={percentage ? [0, 25, 50, 75, 100] : undefined}
                width={percentage ? 45 : 80} tickFormatter={formatValue}
                tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false}
              />
              {markers.map(m=><ReferenceLine key={m._id} x={Date.parse(m.end)} stroke="#e8b45b" strokeDasharray="4 3" />)}
              <Tooltip
                labelFormatter={formatMetricTime} formatter={formatValue} contentStyle={tooltipStyle}
                labelStyle={{ color: "var(--color-ink)" }} cursor={{ stroke: "#8894b4", strokeDasharray: "3 3" }}
              />
              {series.map(({ key, label, color }, seriesIndex) => (
                <Area
                  key={key} name={label} dataKey={key} type="linear" stroke={color} strokeWidth={2} fill={`url(#${gradient}-${key})`}
                  dot={({ cx, cy, index }) => {
                    const isolated = data[index - 1]?.[key] == null && data[index + 1]?.[key] == null;
                    return cx != null && cy != null && (isolated || readings[seriesIndex] <= 2)
                      ? <circle cx={cx} cy={cy} r={3} fill={color} />
                      : null;
                  }}
                  activeDot={{ r: 4, fill: color }} isAnimationActive={false} connectNulls={false}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4 grid h-52 place-items-center rounded-lg border border-dashed border-line bg-canvas/65 px-4 text-center text-sm text-muted">
          {emptyMessage || "No readings in this time range."}
        </div>
      )}
    </section>
  );
}
