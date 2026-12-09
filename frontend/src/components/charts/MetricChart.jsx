"use client";

import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { formatChartTick, formatMetricTime } from "@/utils/metricFormat";

const tooltipStyle = {
  background: "#101f2d",
  border: "1px solid #354658",
  borderRadius: "0.55rem",
};

export default function MetricChart({ title, data, range, series, formatValue, percentage, wide, emptyMessage }) {
  const readings = series.map(({ key }) => data.filter((point) => point[key] != null).length);
  const hasData = readings.some(Boolean);

  return (
    <section className={`panel min-w-0 px-4 py-5 sm:px-5 ${wide ? "lg:col-span-2" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        {series.length > 1 && (
          <ul aria-label="Chart legend" className="flex flex-wrap gap-4 text-sm text-slate-300">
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
            <LineChart data={data} accessibilityLayer margin={{ top: 8, right: 12, left: 0, bottom: 3 }}>
              <CartesianGrid vertical={false} stroke="#273646" strokeDasharray="3 5" />
              <XAxis
                dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]}
                tickFormatter={(value) => formatChartTick(value, range)}
                tick={{ fill: "#aab8c8", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={30}
              />
              <YAxis
                domain={percentage ? [0, 100] : [0, "auto"]}
                ticks={percentage ? [0, 25, 50, 75, 100] : undefined}
                width={percentage ? 45 : 80} tickFormatter={formatValue}
                tick={{ fill: "#aab8c8", fontSize: 11 }} axisLine={false} tickLine={false}
              />
              <Tooltip
                labelFormatter={formatMetricTime} formatter={formatValue} contentStyle={tooltipStyle}
                labelStyle={{ color: "#e2e8f0" }} cursor={{ stroke: "#64748b", strokeDasharray: "3 3" }}
              />
              {series.map(({ key, label, color }, index) => (
                <Line
                  key={key} name={label} dataKey={key} type="linear" stroke={color} strokeWidth={2}
                  dot={readings[index] <= 2 ? { r: 3 } : false}
                  activeDot={{ r: 4 }} isAnimationActive={false} connectNulls={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-4 grid h-52 place-items-center rounded-lg border border-dashed border-white/10 px-4 text-center text-sm text-slate-400">
          {emptyMessage || "No readings in this time range."}
        </div>
      )}
    </section>
  );
}
