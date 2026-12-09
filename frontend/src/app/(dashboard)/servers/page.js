import Link from "next/link";
import { Plus, Server } from "lucide-react";
import EmptyState from "@/components/layout/EmptyState";
import ServerTable from "@/components/servers/ServerTable";
import { readProtectedApi } from "@/lib/serverApi";

export default async function ServersPage() {
  const { servers } = await readProtectedApi("/servers");

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold tracking-[-.05em]">Servers</h1>
          <p className="mt-2 text-muted">Manage your Linux servers and see which agents are reporting.</p>
        </div>
        <Link href="/servers/add" className="action action-primary">
          <Plus size={18} aria-hidden="true" /> Register server
        </Link>
      </div>
      {servers.length ? (
        <ServerTable servers={servers} />
      ) : (
        <EmptyState className="mt-7" icon={Server} title="No servers registered" description="Register a server to generate its unique agent token." />
      )}
    </section>
  );
}
