"use client";

import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";

export default function ServerStatus({ status: savedStatus, serverId }) {
  const reading = useDashboardSocket()?.readingsByServer[serverId];
  const status = reading ? "online" : savedStatus;
  const color = status === "online"
    ? "border-teal-200/20 bg-teal-200/10 text-teal-200"
    : "border-amber-200/20 bg-amber-200/10 text-amber-200";

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${color}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {status === "pending" ? "Pending setup" : <span className="capitalize">{status}</span>}
    </span>
  );
}
