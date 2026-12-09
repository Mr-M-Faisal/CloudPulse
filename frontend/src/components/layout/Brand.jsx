import { Activity } from "lucide-react";
import Link from "next/link";

export default function Brand({ dark = false, href = "/" }) {
  return (
    <Link href={href} className={`inline-flex shrink-0 items-center gap-2.5 text-[1.15rem] font-bold tracking-[-.04em] ${dark ? "text-white" : "text-ink"}`}>
      <span className="brand-mark grid size-9 place-items-center rounded-[.7rem] text-white">
        <Activity size={21} strokeWidth={2.5} aria-hidden="true" />
      </span>
      CloudPulse
    </Link>
  );
}
