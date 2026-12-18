"use client";

import { useWorkspace, Skeleton } from "../workspace/UI";
import { useState, useEffect } from "react";
import { api, apiErrorMessage } from "@/lib/axios";
import dynamic from "next/dynamic";

const MetricChart = dynamic(() => import("@/components/charts/MetricChart"), {
  loading: () => <Skeleton large label="Loading chart" />,
});

export const fmt = (value) =>
  Number.isFinite(value) ? value.toLocaleString("en", { maximumFractionDigits: 2 }) : "—";
export const date = (v) => (v ? new Date(v).toLocaleString() : "—");
export const button = "action action-secondary";
export function useData(path, interval = 0, showPlaceholder = true) {
  const { prefs, tick, toast } = useWorkspace();
  const revision = interval && prefs.refresh === "auto" ? 0 : tick;
  const [request, set] = useState({});
  const [refresh, trigger] = useState(0);
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    if (!path) return;
    const abort = new AbortController();
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const { data } = await api.get(path, { signal: abort.signal, timeout: 60000 });
        if (!abort.signal.aborted) set({ data, path });
      } catch (e) {
        if (!abort.signal.aborted)
          set({ path, error: apiErrorMessage(e, "Could not load data. Check your connection.") });
      } finally {
        loading = false;
      }
    }
    load();
    const timer =
      prefs.refresh === "auto" &&
      interval &&
      setInterval(() => {
        if (!document.hidden && navigator.onLine) load();
      }, interval);
    return () => {
      abort.abort();
      clearInterval(timer);
    };
  }, [path, refresh, interval, prefs.refresh, revision]);
  const reload = () => trigger((x) => x + 1);
  async function act(method, url, data, done) {
    wait(true);
    notify("");
    try {
      const response = await api.request({ method, url, data, timeout: 90000 });
      done?.(response.data);
      toast("Request completed.");
      reload();
    } catch (e) {
      reload();
      notify(apiErrorMessage(e, "Could not complete the request. Please retry."));
    } finally {
      wait(false);
    }
  }
  const current = path === request.path ? request : {};
  const feedback = (
    <>
      {showPlaceholder && path && !current.data && !current.error && <Skeleton />}
      {(message || current.error) && (
        <p role="alert" className="text-danger">
          {message || current.error}{" "}
          <button
            className="underline"
            onClick={() => {
              notify("");
              reload();
            }}
          >
            Retry
          </button>
        </p>
      )}
      {busy && <p role="status">Working…</p>}
    </>
  );
  return { data: current.data, reload, busy, feedback, act };
}
export function Page({ title, subtitle, children }) {
  return (
    <section className="grid min-w-0 gap-5 wrap-anywhere">
      <header>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-muted">{subtitle}</p>
      </header>
      {children}
    </section>
  );
}
export function Cards({ values }) {
  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {Object.entries(values).map(([k, v]) => (
        <div className="panel p-4" key={k}>
          <dt className="text-sm text-muted">{k}</dt>
          <dd className="mt-2 text-xl font-semibold text-brand">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Plot({ title, data, fields, range }) {
  return (
    <MetricChart
      title={title}
      data={data}
      range={range || "Reported period"}
      formatValue={fmt}
      series={Object.entries(fields).map(([key, label], i) => ({
        key,
        label,
        color: ["var(--chart-memory)", "var(--chart-cpu)", "var(--chart-received)"][i],
      }))}
      emptyMessage="Waiting for enough observations."
    />
  );
}
export function Table({ head, rows }) {
  const [index, setIndex] = useState(0);
  if (!rows.length) return <p className="panel p-5 text-muted">No matching records.</p>;
  const last = Math.ceil(rows.length / 12) - 1,
    page = Math.min(index, last);
  return (
    <div role="region" tabIndex={0} aria-label={head.join(", ")} className="panel min-w-0 overflow-x-auto overscroll-x-contain">
      <table className="w-full whitespace-nowrap text-left text-sm">
        <thead className="text-muted">
          <tr>
            {head.map((k) => (
              <th scope="col" className="p-3" key={k}>
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(page * 12, page * 12 + 12).map((row, i) => (
            <tr key={i} className="border-t border-line">
              {row.map((cell, j) => (
                <td className="p-3" key={j}>
                  {cell ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {last > 0 && (
        <div className="sticky left-0 flex flex-wrap items-center gap-3 p-3">
          <button className={button} disabled={!page} onClick={() => setIndex(page - 1)}>
            Previous
          </button>
          {page + 1} / {last + 1}
          <button className={button} disabled={page === last} onClick={() => setIndex(page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
export function Select({ label, value, change, options }) {
  return (
    <label className="field min-w-0">
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {options.map((o) =>
          typeof o === "string" ? (
            <option key={o}>{o}</option>
          ) : (
            <option key={o[0]} value={o[0]}>
              {o[1]}
            </option>
          ),
        )}
      </select>
    </label>
  );
}
export function Field({ label, ...props }) {
  return (
    <label className="field min-w-0">
      {label}
      <input {...props} />
    </label>
  );
}
