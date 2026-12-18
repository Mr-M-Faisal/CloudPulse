"use client";
import { createContext, createElement, useContext, useEffect, useState } from "react";
import { api } from "@/lib/axios";
import { useWorkspace } from "./UI";

// The bell, overview and annotations read one snapshot per signed-in workspace.
const Incidents = createContext(null);
export function IncidentProvider({ children, path }) {
  const snapshot = useResource("/incidents", path);
  return createElement(Incidents.Provider, { value: snapshot }, children);
}

export function useIncidents() {
  return useContext(Incidents);
}

// Each mounted view owns its data. Never share results across accounts.
export function useResource(path, revision = 0) {
  const [result, set] = useState({});
  const { tick, requests } = useWorkspace();
  useEffect(() => {
    if (!path) return;
    const key = path + ":" + tick;
    let request = requests.get(key);
    if (!request) {
      const controller = new AbortController();
      const promise = api.get(path, { signal: controller.signal, timeout: 30000 }).finally(() => {
        if (requests.get(key) === request) requests.delete(key);
      });
      request = { controller, promise, count: 0 };
      requests.set(key, request);
    }
    request.count++;
    let active = true;
    request.promise
      .then(({ data }) => {
        if (active) set({ path, data, updated: new Date().toISOString() });
      })
      .catch((e) => {
        if (active)
          set({
            path,
            error:
              e.response?.status === 401
                ? "Sign in again to continue."
                : e.response?.status === 403
                  ? "Access denied."
                  : "Data unavailable. Retry in a moment.",
          });
      });
    return () => {
      active = false;
      if (!--request.count) {
        request.controller.abort();
        if (requests.get(key) === request) requests.delete(key);
      }
    };
  }, [requests, path, tick, revision]);
  return result.path === path ? result : {};
}
export function incidentEvents(incidents = []) {
  return incidents
    .flatMap((i) =>
      [
        ["opened", i.openedAt],
        ["resolved", i.resolvedAt],
      ]
        .filter(([, time]) => time)
        .map(([event, time]) => ({
          key: i.id + event,
          title: i.title,
          event,
          time,
          severity: event === "resolved" ? "Recovery" : "Incident",
          href: "/incidents#" + i.id,
        })),
    )
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
}
