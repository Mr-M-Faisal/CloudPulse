"use client";

import { useEffect, useState } from "react";
import { createMetricSocket } from "@/lib/socket";
import { getSocketTicket } from "@/services/authService";

export function useSocket() {
  const [status, setStatus] = useState("connecting");
  const [connectionCount, setConnectionCount] = useState(0);
  const [readingsByServer, setReadingsByServer] = useState({});

  useEffect(() => {
    const abort = new AbortController();
    let sessionExpired = false;
    let retryTimer;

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
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        if (!sessionExpired) socket.connect();
      }, 3000);
    }

    socket.on("connect", () => {
      clearTimeout(retryTimer);
      setStatus("live");
      setConnectionCount((count) => count + 1);
    });
    socket.on("connect_error", () => {
      if (sessionExpired) return;
      setStatus("reconnecting");
      if (!socket.active) scheduleReconnect();
    });
    socket.on("disconnect", (reason) => {
      if (sessionExpired) return;
      setStatus("reconnecting");
      if (reason === "io server disconnect") scheduleReconnect();
    });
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
    });

    socket.connect();
    return () => {
      abort.abort();
      clearTimeout(retryTimer);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);

  return { status, connectionCount, readingsByServer };
}
