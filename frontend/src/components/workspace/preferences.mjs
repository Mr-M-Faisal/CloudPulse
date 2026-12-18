import { modes, accents } from "./appearance.mjs";

export const widgets = {
  summary: "Status summary",
  attention: "Needs attention",
  favorites: "Favorites",
  telemetry: "Resource usage",
  fleet: "Server fleet",
  activity: "Recent activity",
  delivery: "Delivery and cloud costs",
  health: "Health and recommendations",
  containers: "Container status",
};
export const choices = {
  theme: Object.keys(modes),
  accent: Object.keys(accents),
  density: ["comfortable", "compact"],
  range: ["1h", "6h", "24h", "7d"],
  zone: ["local", "UTC"],
  clock: ["24h", "12h"],
  refresh: ["auto", "30", "60", "300", "manual"],
  units: ["binary", "decimal"],
};
export const defaults = {
  ...Object.fromEntries(Object.entries(choices).map(([k, v]) => [k, v[0]])),
  collapsed: false,
  guide: true,
  badge: true,
  annotations: true,
  order: Object.keys(widgets),
  hidden: ["health", "containers"],
  pins: [],
  read: [],
};
export function normalize(input) {
  const out = { ...defaults };
  for (const [key, options] of Object.entries(choices))
    if (options.includes(input?.[key])) out[key] = input[key];
  for (const key of ["guide", "badge", "collapsed", "annotations"])
    if (typeof input?.[key] === "boolean") out[key] = input[key];
  for (const key of ["pins", "read", "order", "hidden"]) {
    const list = input?.[key];
    if (!Array.isArray(list)) continue;
    const clean = [...new Set(list.filter((s) => typeof s === "string" && s.length <= 140))];
    if (key === "order" || key === "hidden") {
      const valid = clean.filter((s) => Object.hasOwn(widgets, s));
      out[key] =
        key === "order"
          ? [...new Set([...valid, ...defaults.order])]
          : valid.length === defaults.order.length
            ? []
            : valid;
    } else out[key] = clean.slice(0, key === "pins" ? 100 : 500);
  }
  return out;
}
export function csv(headers, rows) {
  const field = (v) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^(?:\s*[=+@\-＝＋＠－]|[\t\r\n])/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return [headers, ...rows].map((row) => row.map(field).join(",")).join("\r\n");
}
export function formatTime(value, prefs, short = false) {
  if (!value || !Number.isFinite(+new Date(value))) return "—";
  return new Intl.DateTimeFormat("en", {
    ...(short ? {} : { month: "short", day: "numeric", timeZoneName: "short" }),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: prefs.clock === "24h" ? "h23" : "h12",
    timeZone: prefs.zone === "UTC" ? "UTC" : undefined,
  }).format(new Date(value));
}
