"use client";

import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";

const colors = {
  online: "border-teal-200/20 bg-teal-200/10 text-teal-200",
  offline: "border-rose-200/20 bg-rose-200/10 text-rose-200",
  pending: "border-amber-200/20 bg-amber-200/10 text-amber-200",
};

export default function ServerStatus({ status: savedStatus, serverId, statusUpdatedAt }) {
  const live = useDashboardSocket()?.statusesByServer[serverId];
  const status = live && (!statusUpdatedAt || live.statusUpdatedAt >= statusUpdatedAt) ? live.status : savedStatus;
  const color = colors[status] ?? colors.pending;

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${color}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {status === "pending" ? "Pending setup" : <span className="capitalize">{status}</span>}
    </span>
  );
}
