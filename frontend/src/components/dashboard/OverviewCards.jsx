import { Clock3, Cpu, HardDrive, MemoryStick } from "lucide-react";
import { formatDuration, formatPercent } from "@/utils/metricFormat";

const cards = [
  { label: "CPU usage", key: "cpuUsage", icon: Cpu, color: "text-teal-300", format: formatPercent },
  { label: "Memory usage", key: "memoryUsage", icon: MemoryStick, color: "text-sky-300", format: formatPercent },
  { label: "Disk usage", key: "diskUsage", icon: HardDrive, color: "text-amber-200", format: formatPercent },
  { label: "Uptime", key: "uptimeSeconds", icon: Clock3, color: "text-violet-300", format: formatDuration },
];

export default function OverviewCards({ reading }) {
  return (
    <dl aria-label="Latest metric values" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ label, key, icon: Icon, color, format }) => (
        <div key={key} className="panel min-w-0 p-4 sm:p-5">
          <dt className="flex items-center gap-2 text-sm font-medium text-slate-300">
            <Icon size={17} className={`shrink-0 ${color}`} aria-hidden="true" />
            {label}
          </dt>
          <dd className="mt-3 break-words text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
            {reading?.[key] == null ? "—" : format(reading[key])}
          </dd>
        </div>
      ))}
    </dl>
  );
}
