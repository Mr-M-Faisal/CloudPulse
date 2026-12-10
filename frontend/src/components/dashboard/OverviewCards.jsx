import { Clock3, Cpu, HardDrive, MemoryStick } from "lucide-react";
import { formatDuration, formatPercent } from "@/utils/metricFormat";

const cards = [
  { label: "CPU usage", key: "cpuUsage", icon: Cpu, color: "text-brand", format: formatPercent },
  { label: "Memory usage", key: "memoryUsage", icon: MemoryStick, color: "text-[#6de5e7]", format: formatPercent },
  { label: "Disk usage", key: "diskUsage", icon: HardDrive, color: "text-warning", format: formatPercent },
  { label: "Uptime", key: "uptimeSeconds", icon: Clock3, color: "text-brand", format: formatDuration },
];

export default function OverviewCards({ reading }) {
  return (
    <dl aria-label="Latest metric values" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ label, key, icon: Icon, color, format }) => (
        <div key={key} className="panel min-w-0 p-4 sm:p-5">
          <dt className="flex items-center gap-2 text-sm font-medium text-muted">
            <Icon size={17} className={`shrink-0 ${color}`} aria-hidden="true" />
            {label}
          </dt>
          <dd className="mt-3 break-words font-mono text-2xl font-medium tracking-tight tabular-nums sm:text-3xl">
            {reading?.[key] == null ? "—" : format(reading[key])}
          </dd>
          {format === formatPercent && reading?.[key] != null && (
            <div className={`usage-meter ${color}`} aria-hidden="true">
              <span style={{ width: `${reading[key]}%` }} />
            </div>
          )}
        </div>
      ))}
    </dl>
  );
}
