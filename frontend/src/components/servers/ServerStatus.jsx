"use client";

import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";

const colors = {
  revoked: "border-line bg-canvas text-muted",
  online: "border-success/20 bg-success/10 text-success",
  offline: "border-danger/20 bg-danger/10 text-danger",
  pending: "border-warning/20 bg-warning/10 text-warning",
};

export function getServerStatus(savedStatus, statusUpdatedAt, live) {
  return live && (!statusUpdatedAt || live.statusUpdatedAt >= statusUpdatedAt) ? live.status : savedStatus;
}

export default function ServerStatus({ status: savedStatus, serverId, statusUpdatedAt }) {
  const live = useDashboardSocket()?.statusesByServer[serverId];
  const status = getServerStatus(savedStatus, statusUpdatedAt, live);
  const color = colors[status] ?? colors.pending;

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${color}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {status === "pending" ? "Pending setup" : <span className="capitalize">{status}</span>}
    </span>
  );
}
