import { Activity } from "lucide-react";
import Link from "next/link";

export default function Brand() {
  return (
    <Link href="/" className="inline-flex shrink-0 items-center gap-3 text-lg font-semibold">
      <span className="grid size-9 place-items-center rounded-lg bg-teal-300 text-slate-950">
        <Activity size={21} aria-hidden="true" />
      </span>
      CloudPulse
    </Link>
  );
}
