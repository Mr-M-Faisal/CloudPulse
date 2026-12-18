import { trace } from "../charts/stats.mjs";
import { Clock3, Cpu, HardDrive, MemoryStick } from "lucide-react";
import { formatDuration, formatPercent } from "@/utils/metricFormat";

const cards = [
  { label: "CPU usage", key: "cpuUsage", icon: Cpu, color: "text-(--chart-cpu)", format: formatPercent },
  {
    label: "Memory usage",
    key: "memoryUsage",
    icon: MemoryStick,
    color: "text-(--chart-memory)",
    format: formatPercent,
  },
  { label: "Disk usage", key: "diskUsage", icon: HardDrive, color: "text-(--chart-disk)", format: formatPercent },
  { label: "Uptime", key: "uptimeSeconds", icon: Clock3, color: "text-(--chart-uptime)", format: formatDuration },
];

function Change({ history, metric }) {
  const values = history.slice(-2).map((row) => row[metric]);
  if (values.length < 2 || !values.every(Number.isFinite)) return null;
  const diff = values[1] - values[0];
  return (
    <small className="mt-2 block text-muted">
      {diff > 0 ? "+" : ""}
      {diff.toFixed(1)} pp · vs prior interval
    </small>
  );
}
export default function OverviewCards({ reading, history = [] }) {
  return (
    <dl aria-label="Latest metric values" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ label, key, icon: Icon, color, format }) => (
        <div
          key={key}
          data-metric={key}
          title={
            key === "uptimeSeconds"
              ? "Time since last system boot"
              : "Latest sample · trend shows interval averages for the selected window"
          }
          className="panel min-w-0 p-4 sm:p-5"
        >
          <dt className="flex items-center gap-2 text-sm font-medium text-muted">
            <Icon size={17} className={`shrink-0 ${color}`} aria-hidden="true" />
            {label}
          </dt>
          <dd className="mt-3 break-words font-mono text-2xl font-medium tracking-tight tabular-nums sm:text-3xl">
            {reading?.[key] == null ? "—" : format(reading[key])}
          </dd>
          {format === formatPercent && reading?.[key] != null && (
            <dd>
              <svg
                aria-hidden="true"
                className={"w-full h-8 mt-1 " + color}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <path
                  d={trace(history, key)}
                  stroke="currentColor"
                  vectorEffect="non-scaling-stroke"
                  fill="none"
                  strokeWidth="1.6"
                />
              </svg>
              <div className={`usage-meter ${color}`} aria-hidden="true">
                <span style={{ width: `${reading[key]}%` }} />
              </div>
              <Change history={history} metric={key} />
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}
