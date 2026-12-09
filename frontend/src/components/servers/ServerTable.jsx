import Link from "next/link";
import ServerStatus from "./ServerStatus";

export default function ServerTable({ servers }) {
  return (
    <div className="panel mt-7 overflow-x-auto">
      <table className="w-full min-w-md text-left text-sm">
        <thead className="border-b border-white/10 text-slate-300">
          <tr>
            <th scope="col" className="px-4 py-3 sm:px-6">Server</th>
            <th scope="col" className="px-4 py-3 sm:px-6">Hostname</th>
            <th scope="col" className="px-4 py-3 sm:px-6">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {servers.map((server) => (
            <tr key={server.id}>
              <th scope="row" className="max-w-56 px-4 py-4 font-medium wrap-anywhere sm:px-6">
                <Link href={`/servers/${server.id}`} className="text-teal-300 hover:underline">
                  {server.name}
                </Link>
              </th>
              <td className="max-w-64 px-4 py-4 wrap-anywhere text-slate-300 sm:px-6">{server.hostname}</td>
              <td className="px-4 py-4 sm:px-6">
                <ServerStatus status={server.status} serverId={server.id} statusUpdatedAt={server.statusUpdatedAt} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
