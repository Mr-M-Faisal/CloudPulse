import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import MonitoringDashboard from "@/components/dashboard/MonitoringDashboard";
import CloudWatchPanel from "@/components/servers/CloudWatchPanel";
import LastSeen from "@/components/servers/LastSeen";
import AgentSetup from "@/components/servers/AgentSetup";
import RemoveServerButton from "@/components/servers/RemoveServerButton";
import ServerStatus from "@/components/servers/ServerStatus";
import { readProtectedApi } from "@/lib/serverApi";

const registeredDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export default async function ServerDetailsPage({ params }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const { server } = await readProtectedApi(`/servers/${id}`);

  return (
    <div className="grid gap-8">
      <section>
        <Link href="/servers" className="inline-flex items-center gap-2 text-sm text-brand hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back to servers
        </Link>
        <div className="panel mt-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="min-w-0 text-3xl font-semibold tracking-tight wrap-anywhere">{server.name}</h1>
            <ServerStatus status={server.status} serverId={server.id} statusUpdatedAt={server.statusUpdatedAt} />
          </div>
          <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-muted">Hostname</dt>
              <dd className="mt-1 wrap-anywhere">{server.hostname || "Auto-detect on connection"}</dd>
            </div>
            <div>
              <dt className="text-muted">Registered</dt>
              <dd className="mt-1"><time dateTime={server.createdAt}>{registeredDate.format(new Date(server.createdAt))}</time></dd>
            </div>
            <div>
              <dt className="text-muted">Server ID</dt>
              <dd className="mt-1 font-mono break-all">{server.id}</dd>
            </div>
            <div>
              <dt className="text-muted">Last seen (UTC)</dt>
              <dd className="mt-1"><LastSeen serverId={server.id} savedTime={server.lastSeenAt} /></dd>
            </div>
          </dl>
          <div className="mt-7 border-t border-line pt-5">
            <Link className="action action-secondary mr-3" href={"/docker?server="+server.id}>Docker</Link>
            <RemoveServerButton id={server.id} />
          </div>
        </div>
      </section>
      <AgentSetup server={server} />
      <MonitoringDashboard key={server.installedAt || server.id} serverId={server.id} />
      {server.cloudWatchAvailable && <CloudWatchPanel serverId={server.id} />}
    </div>
  );
}
