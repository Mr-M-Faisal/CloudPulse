"use client";

import { useEffect, useState } from "react";
import { apiErrorMessage } from "@/lib/axios";
import { getMetricChart } from "@/services/metricService";

export function useMetricChart(serverId, range, connectionCount, readingCount) {
  const [requestCount, setRequestCount] = useState(0);
  const [result, setResult] = useState(null);
  const key = `${serverId}:${range}`;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    // A burst of live events triggers one request for the newest chart snapshot.
    const timer = setTimeout(async () => {
      try {
        const data = await getMetricChart(serverId, range, signal);
        if (!signal.aborted) setResult({ key, data, error: "" });
      } catch (error) {
        if (!signal.aborted) {
          const message = apiErrorMessage(error, "Could not load metric history. Try again.");
          setResult((previous) => ({
            key,
            data: previous?.key === key ? previous.data : null,
            error: message,
          }));
        }
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [serverId, range, key, connectionCount, readingCount, requestCount]);

  return {
    data: result?.key === key ? result.data : null,
    error: result?.key === key ? result.error : "",
    refresh: () => setRequestCount((count) => count + 1),
  };
}
