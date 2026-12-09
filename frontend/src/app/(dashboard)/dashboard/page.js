import Link from "next/link";
import { ArrowUpRight, Server } from "lucide-react";

export default function DashboardPage() {
  return (
    <section>
      <h1 className="text-4xl font-semibold tracking-tight">Overview</h1>
      <Link href="/servers" className="panel mt-7 flex max-w-lg items-center gap-4 p-5 hover:border-teal-300/50">
        <Server className="shrink-0 text-teal-300" aria-hidden="true" />
        <div className="grow">
          <h2 className="font-semibold">Servers</h2>
          <p className="mt-1 text-sm text-slate-300">Register a Linux server or manage your existing servers.</p>
        </div>
        <ArrowUpRight size={18} className="shrink-0 text-teal-300" aria-hidden="true" />
      </Link>
    </section>
  );
}
