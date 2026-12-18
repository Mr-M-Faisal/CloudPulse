"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createMetricSocket } from "@/lib/socket";
import { getSocketTicket } from "@/services/authService";

export function useSocket() {
  const router = useRouter();
  const [status, setStatus] = useState("connecting");
  const [connectionCount, setConnectionCount] = useState(0);
  const [readingsByServer, setReadingsByServer] = useState({});
  const [statusesByServer, setStatusesByServer] = useState({});

  useEffect(() => {
    const abort = new AbortController();
    let sessionExpired = false;
    let hasConnected = false;
    let retryTimer;
    let failures = 0;

    const socket = createMetricSocket(async (authorize) => {
      try {
        const ticket = await getSocketTicket(abort.signal);
        if (!abort.signal.aborted) authorize({ ticket });
      } catch (error) {
        if (abort.signal.aborted) return;
        if (error.response?.status === 401) {
          sessionExpired = true;
          setStatus("expired");
        }
        authorize({});
      }
    });

    function scheduleReconnect() {
      if (failures >= 8 || retryTimer || sessionExpired || abort.signal.aborted || !navigator.onLine) return;
      const delay = Math.min(30_000, 1000 * 2 ** Math.min(failures++, 5));
      retryTimer = setTimeout(() => {
        retryTimer = undefined;
        if (!sessionExpired && navigator.onLine && !socket.connected) socket.connect();
      }, delay * (0.8 + Math.random() * 0.2));
    }

    socket.on("connect", () => {
      clearTimeout(retryTimer);
      retryTimer = undefined;
      failures = 0;
      setStatus("live");
      setConnectionCount((count) => count + 1);
      if (hasConnected) router.refresh();
      hasConnected = true;
    });
    function reconnect() {
      if (sessionExpired || socket.connected) return;
      setStatus("reconnecting");
      scheduleReconnect();
    }
    function resume() {
      if (document.hidden || sessionExpired) return;
      if (socket.connected) {
        if (navigator.onLine) setStatus("live");
        setConnectionCount(count => count + 1);
        router.refresh();
        return;
      }
      if (failures >= 8 || !retryTimer) {
        failures = 0;
        reconnect();
      }
    }
    function offline() {
      clearTimeout(retryTimer);
      retryTimer = undefined;
      if (!sessionExpired) setStatus("reconnecting");
    }
    function restorePage(event) {
      if (event.persisted) resume();
    }
    window.addEventListener("pageshow", restorePage);
    window.addEventListener("online", resume);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", resume);
    socket.on("connect_error", reconnect);
    socket.on("disconnect", reconnect);
    socket.on("metric:updated", (reading) => {
      setReadingsByServer((previous) => {
        const current = previous[reading.serverId];
        return {
          ...previous,
          [reading.serverId]: {
            latest: !current || reading.timestamp >= current.latest.timestamp ? reading : current.latest,
            lastSeenAt: !current || reading.lastSeenAt >= current.lastSeenAt ? reading.lastSeenAt : current.lastSeenAt,
            count: (current?.count ?? 0) + 1,
          },
        };
      });
      updateServerStatus({ ...reading, status: "online" });
    });
    socket.on("server:status", updateServerStatus);

    function updateServerStatus({ serverId, status: nextStatus, statusUpdatedAt }) {
      setStatusesByServer((previous) => {
        const current = previous[serverId];
        if (current && current.statusUpdatedAt > statusUpdatedAt) return previous;
        return { ...previous, [serverId]: { status: nextStatus, statusUpdatedAt } };
      });
    }

    socket.connect();
    return () => {
      window.removeEventListener("pageshow", restorePage);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", resume);
      abort.abort();
      clearTimeout(retryTimer);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [router]);

  return { status, connectionCount, readingsByServer, statusesByServer };
}
