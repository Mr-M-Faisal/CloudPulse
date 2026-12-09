import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import RemoveServerButton from "@/components/servers/RemoveServerButton";
import ServerStatus from "@/components/servers/ServerStatus";
import { readProtectedApi } from "@/lib/serverApi";

const registeredDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const heartbeatDate = new Intl.DateTimeFormat("en", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});

export default async function ServerDetailsPage({ params }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const { server } = await readProtectedApi(`/servers/${id}`);

  return (
    <section className="max-w-2xl">
      <Link href="/servers" className="inline-flex items-center gap-2 text-sm text-teal-300 hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> Back to servers
      </Link>
      <div className="panel mt-5 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 text-3xl font-semibold tracking-tight wrap-anywhere">{server.name}</h1>
          <ServerStatus status={server.status} />
        </div>
        <dl className="mt-6 grid gap-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-400">Hostname</dt>
            <dd className="mt-1 wrap-anywhere">{server.hostname}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Registered</dt>
            <dd className="mt-1"><time dateTime={server.createdAt}>{registeredDate.format(new Date(server.createdAt))}</time></dd>
          </div>
          <div>
            <dt className="text-slate-400">Server ID</dt>
            <dd className="mt-1 font-mono break-all">{server.id}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Last seen (UTC)</dt>
            <dd className="mt-1">
              {server.lastSeenAt
                ? <time dateTime={server.lastSeenAt}>{heartbeatDate.format(new Date(server.lastSeenAt))}</time>
                : "Awaiting first reading"}
            </dd>
          </div>
        </dl>
        <div className="mt-7 border-t border-white/10 pt-5">
          <RemoveServerButton id={server.id} />
        </div>
      </div>
    </section>
  );
}
