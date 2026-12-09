import Link from "next/link";
import { Plus, Server } from "lucide-react";
import ServerTable from "@/components/servers/ServerTable";
import { readProtectedApi } from "@/lib/serverApi";

export default async function ServersPage() {
  const { servers } = await readProtectedApi("/servers");

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">Servers</h1>
        <Link href="/servers/add" className="action action-primary">
          <Plus size={18} aria-hidden="true" /> Register server
        </Link>
      </div>
      {servers.length ? (
        <ServerTable servers={servers} />
      ) : (
        <div className="panel mt-7 grid justify-items-start gap-3 p-6 sm:p-8">
          <Server size={27} className="text-teal-300" aria-hidden="true" />
          <h2 className="text-xl font-semibold">No servers registered</h2>
          <p className="text-slate-300">Register a server to generate its unique agent token.</p>
        </div>
      )}
    </section>
  );
}
