import { ArrowUpRight, Server } from "lucide-react";
import Link from "next/link";
import ServerStatus from "./ServerStatus";

export default function ServerTable({ servers, className = "mt-7" }) {
  return (
    <div className={`panel overflow-x-auto ${className}`}>
      <table className="w-full table-fixed text-left text-sm">
        <thead className="border-b border-line bg-canvas/75 text-xs text-muted">
          <tr>
            <th scope="col" className="px-3 py-3 font-semibold sm:px-6">Server</th>
            <th scope="col" className="hidden px-6 py-3 font-semibold sm:table-cell">Hostname</th>
            <th scope="col" className="w-29 px-2 py-3 font-semibold sm:w-40 sm:px-6">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {servers.map((server) => (
            <tr key={server.id} className="transition-colors hover:bg-canvas/50">
              <th scope="row" className="px-3 py-3.5 font-semibold wrap-anywhere sm:px-6">
                <Link href={`/servers/${server.id}`} className="flex w-fit items-center gap-2 rounded text-ink hover:text-brand">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand/9 text-brand"><Server size={15} aria-hidden="true" /></span>
                  <span className="min-w-0">
                    {server.name}
                    <span className="block font-mono text-xs font-normal text-muted sm:hidden">{server.hostname}</span>
                  </span>
                  <ArrowUpRight size={13} className="hidden shrink-0 text-muted sm:block" aria-hidden="true" />
                </Link>
              </th>
              <td className="hidden px-6 py-3.5 font-mono text-xs wrap-anywhere text-muted sm:table-cell">{server.hostname}</td>
              <td className="px-2 py-3.5 sm:px-6">
                <ServerStatus status={server.status} serverId={server.id} statusUpdatedAt={server.statusUpdatedAt} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
