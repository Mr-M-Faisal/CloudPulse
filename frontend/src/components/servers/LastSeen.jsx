"use client";

import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";

const formatDate = new Intl.DateTimeFormat("en", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});

export default function LastSeen({ serverId, savedTime }) {
  const liveTime = useDashboardSocket()?.readingsByServer[serverId]?.lastSeenAt;
  const latest = liveTime && (!savedTime || liveTime > savedTime) ? liveTime : savedTime;

  return latest
    ? <time dateTime={latest}>{formatDate.format(new Date(latest))}</time>
    : "Awaiting first reading";
}
