import { Activity, Cpu, MemoryStick, Timer } from "lucide-react";

const bars = [27, 35, 31, 49, 41, 52, 40, 60, 53, 63, 53, 70, 63, 82, 67, 58, 72, 60, 74, 68, 85, 73, 88, 78];
const metrics = [
  { label: "CPU", value: "24.8%", icon: Cpu },
  { label: "Memory", value: "61.2%", icon: MemoryStick },
  { label: "Uptime", value: "14d 6h", icon: Timer },
];

export default function ProductPreview() {
  return (
    <figure className="preview-board">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Activity size={16} className="text-[#baaaff]" aria-hidden="true" />
          Infrastructure overview
        </div>
        <figcaption className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-[#dad5f6]">Sample data</figcaption>
      </div>
      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div className="preview-card" key={label}>
            <dt className="flex items-center gap-1.5 text-xs text-[#ccc7eb]"><Icon size={13} aria-hidden="true" />{label}</dt>
            <dd className="mt-1.5 whitespace-nowrap text-[clamp(1rem,2.3vw,1.65rem)] font-semibold tracking-tight tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="preview-card mt-3 sm:p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold">Resource activity</span>
          <span className="text-[#ccc7eb]">Last 24 hours</span>
        </div>
        <div className="preview-grid" aria-hidden="true">
          {bars.map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
        </div>
        <div className="mt-2.5 flex justify-between text-[.65rem] tabular-nums text-[#ccc7eb]" aria-hidden="true">
          <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>Now</span>
        </div>
      </div>
    </figure>
  );
}
