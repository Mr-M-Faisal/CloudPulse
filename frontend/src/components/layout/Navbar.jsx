"use client";
import {
  Activity,
  Bell,
  BellRing,
  Boxes,
  ChevronRight,
  Command,
  GitBranch,
  Globe2,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  Plug,
  Plus,
  Search,
  Server,
  Settings,
  ShieldAlert,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useCallback, useMemo } from "react";
import { logoutUser } from "@/services/authService";
import { useDashboardSocket } from "@/components/dashboard/DashboardSocketProvider";
import Brand from "./Brand";
import { Workspace, Dialog, useWorkspace } from "../workspace/UI";
import { Appearance, icons } from "../workspace/Appearance";
import { appearance, remember, applyAppearance } from "../workspace/appearance.mjs";
import { normalize } from "../workspace/preferences.mjs";
import { incidentEvents, useResource, IncidentProvider, useIncidents } from "../workspace/resources";

export const sections = [
  ["Workspace", [["/dashboard", "Overview", LayoutDashboard]]],
  [
    "Monitoring",
    [
      ["/servers", "Servers", Server],
      ["/docker", "Docker", Boxes],
      ["/monitors", "Websites & APIs", Globe2],
    ],
  ],
  [
    "Operations",
    [
      ["/alerts", "Alerts", BellRing],
      ["/incidents", "Incidents", ShieldAlert],
      ["/deployments", "Deployments", GitBranch],
    ],
  ],
  [
    "Insights",
    [
      ["/infrastructure-health", "Infrastructure Health", HeartPulse],
      ["/costs", "Cloud Costs", Wallet],
    ],
  ],
  [
    "Manage",
    [
      ["/integrations", "Integrations", Plug],
      ["/settings", "Settings", Settings],
    ],
  ],
];
const pages = sections.flatMap(([, links]) => links);
const create = [
  ["/servers/add", "Add server", Server],
  ["/monitors#new-monitor", "Add website or API monitor", Globe2],
  ["/alerts#new-rule", "Create alert rule", BellRing],
  ["/integrations", "Connect integration", Plug],
  ["/costs", "Manage cloud budgets", Wallet],
];
const titles = {
  drawer: "Navigation",
  search: "Search workspace",
  create: "Quick add",
  profile: "Account",
  help: "Keyboard shortcuts",
  notifications: "Notifications",
  theme: "Appearance",
};
export function Shortcuts() {
  return (
    <dl className="cp-stack">
      {[
        ["Ctrl / ⌘ + K", "Search and navigate"],
        ["?", "Keyboard shortcuts"],
        ["Esc", "Close a dialog or exit focus mode"],
        ["↑ ↓ Enter", "Choose a search result"],
      ].map(([key, label]) => (
        <div key={key} className="cp-row">
          <dt>{label}</dt>
          <dd>
            <kbd>{key}</kbd>
          </dd>
        </div>
      ))}
    </dl>
  );
}
function Rail({ path, small, close, count }) {
  return (
    <>
      <Brand href="/dashboard" />
      <nav aria-label="Dashboard navigation">
        {sections.map(([group, links]) => (
          <div key={group}>
            <div className="cp-caption">{group}</div>
            {links.map(([href, label, Icon]) => (
              <Link
                key={href}
                prefetch={false}
                href={href}
                onClick={close}
                aria-label={label}
                title={small ? label : undefined}
                aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}
              >
                <Icon size={17} />
                <span>{label}</span>
                {href === "/incidents" && count > 0 && <b>{count}</b>}
              </Link>
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}
function EventBell({ open, active, close }) {
  const { prefs, save } = useWorkspace();
  const [filter, setFilter] = useState("All");
  const { data, error } = useIncidents();
  const events = incidentEvents(data?.incidents);
  const unread = events.filter((e) => !prefs.read.includes(e.key));
  const mark = (keys) => save({ read: [...keys, ...prefs.read] });
  return (
    <>
      <button
        className="cp-icon relative"
        title="Notifications"
        aria-label={"Notifications" + (unread.length ? " · " + unread.length + " unread" : "")}
        onClick={open}
      >
        <Bell size={18} />
        {prefs.badge && unread.length > 0 && <b className="cp-count">{unread.length}</b>}
      </button>
      {active && (
        <Dialog title="Notifications" close={close}>
          <div className="cp-row">
            <select
              aria-label="Event type"
              className="cp-select"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {["All", "Incident", "Recovery"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button
              className="text-brand"
              disabled={!unread.length}
              onClick={() => mark(events.map((e) => e.key))}
            >
              Mark all as read
            </button>
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : !data ? (
            <p>Loading…</p>
          ) : (
            <EventList
              events={events.filter((e) => filter === "All" || e.severity === filter)}
              close={close}
              mark={mark}
            />
          )}
          <Link href="/incidents" onClick={close} className="text-brand">
            View incident history →
          </Link>
        </Dialog>
      )}
    </>
  );
}
export function EventList({ events, close, mark }) {
  const { prefs } = useWorkspace();
  const [now, setNow] = useState(null);
  useEffect(() => {
    const timeout = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => {
      clearTimeout(timeout);
      clearInterval(t);
    };
  }, []);
  return (
    <ul className="cp-events">
      {events.length ? (
        events.map((e) => {
          const mins = Math.max(0, Math.floor((now - Date.parse(e.time)) / 60000));
          return (
            <li className="cp-row" key={e.key}>
              <Link
                onClick={() => {
                  mark?.([e.key]);
                  close?.();
                }}
                href={e.href}
              >
                <span
                  className={
                    e.severity === "Incident"
                      ? "text-danger"
                      : e.severity === "Recovery"
                        ? "text-success"
                        : "text-accent"
                  }
                >
                  {e.event}
                </span>{" "}
                {e.title}
              </Link>
              <time dateTime={e.time} title={e.time}>
                {!now
                  ? e.time.slice(0, 10)
                  : mins < 1
                    ? "Just now"
                    : mins < 60
                      ? mins + "m ago"
                      : mins < 1440
                        ? Math.floor(mins / 60) + "h ago"
                        : Math.floor(mins / 1440) + "d ago"}
              </time>
              {mark && !prefs.read.includes(e.key) && (
                <button className="text-brand" onClick={() => mark([e.key])}>
                  Mark read
                </button>
              )}
            </li>
          );
        })
      ) : (
        <li className="py-4 text-muted">No matching events.</li>
      )}
    </ul>
  );
}
function SearchPanel({ quick, close }) {
  const router = useRouter();
  const { open } = useWorkspace();
  const [text, set] = useState(""),
    [query, search] = useState(""),
    [index, move] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      search(text.trim().toLowerCase());
      move(0);
    }, 150);
    return () => clearTimeout(timer);
  }, [text]);
  const servers = useResource(!quick && "/servers"),
    monitors = useResource(!quick && "/monitors"),
    incidents = useIncidents(),
    delivery = useResource(!quick && "/deployments");
  const host =
    servers.data?.servers?.find(
      (s) =>
        s.id === location.pathname.split("/")[2] ||
        s.id === new URLSearchParams(location.search).get("server"),
    ) || servers.data?.servers?.[0];
  const containers = useResource(host?.lastSeenAt && host.status !== "revoked" && "/docker/" + host.id);
  const entries = [
    ...create,
    ...(quick
      ? []
      : [
          ...pages,
          ["theme", "Switch theme", Moon],
          ...(containers.data?.latest?.items || []).map((item) => [
            "/docker?server=" + host.id + "&container=" + item.id,
            item.name,
            Boxes,
            "Container · " + host.name,
          ]),
          ...(servers.data?.servers || []).map((s) => ["/servers/" + s.id, s.name, Server, "Server"]),
          ...(monitors.data?.monitors || []).map((s) => [
            "/monitors#" + s.id,
            s.name,
            Globe2,
            "Endpoint",
            s.url,
          ]),
          ...(incidents.data?.incidents || []).map((s) => [
            "/incidents#" + s.id,
            s.title,
            ShieldAlert,
            "Incident",
          ]),
          ...(delivery.data?.projects || []).map((s) => [
            "/deployments#" + s._id,
            s.name,
            GitBranch,
            s.provider,
          ]),
        ]),
  ]
    .filter(([, label, , kind, alias]) =>
      (label + " " + (kind || "") + " " + (alias || "")).toLowerCase().includes(query),
    )
    .sort((a, b) => Number(b[1].toLowerCase() === query) - Number(a[1].toLowerCase() === query))
    .slice(0, 60);
  function choose(href) {
    close();
    if (href === "theme") open("theme");
    else router.push(href);
  }
  return (
    <>
      {!quick && (
        <input
          className="cp-select w-full mb-3"
          ref={(el) => {
            if (el && !el.dataset.focused) {
              el.dataset.focused = "1";
              requestAnimationFrame(() => el.focus());
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-label="Search resources"
          aria-controls="cp-results"
          aria-activedescendant={entries.length ? "result-" + index : undefined}
          placeholder="Search pages, servers, monitors, incidents…"
          value={text}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (!entries.length || query !== text.trim().toLowerCase()) return;
            if (e.key === "Enter" && entries[index]) choose(entries[index][0]);
            if (["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              const next = (index + (e.key === "ArrowDown" ? 1 : -1) + entries.length) % entries.length;
              move(next);
              document.getElementById("result-" + next)?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
      )}
      <div id="cp-results" role={quick ? undefined : "listbox"} aria-label="Destinations">
        {entries.map(([href, label, Icon, kind], i) => (
          <button
            className="cp-option"
            key={label + href}
            id={"result-" + i}
            role={quick ? undefined : "option"}
            aria-selected={quick ? undefined : i === index}
            onClick={() => choose(href)}
          >
            <Icon size={16} />
            {label}
            <small>{kind}</small>
          </button>
        ))}
      </div>
      {!entries.length && <p>No results. Try another name.</p>}
      {[servers, monitors, incidents, delivery].some((r) => r.error) && (
        <p className="text-warning">Some resources could not load.</p>
      )}
    </>
  );
}
function Status() {
  const { status } = useDashboardSocket();
  return (
    <span
      className={"cp-connection " + (status === "live" ? "text-success" : "text-warning")}
      role="status"
      data-warning={status === "expired" || status === "reconnecting"}
      title="Dashboard socket connection"
    >
      <Activity size={16} />
      {status === "live" ? "Connected" : status === "expired" ? "Session expired" :
        status === "reconnecting" ? "Reconnecting · readings may be stale" : status}
    </span>
  );
}
export default function Navbar({ children, user, theme, accent }) {
  const path = usePathname(),
    router = useRouter(),
    key = "cp:v1:" + user.id;
  const [prefs, update] = useState(() => normalize({ theme, accent })),
    [ready, setReady] = useState(false),
    [panel, open] = useState(null),
    [message, toast] = useState(""),
    [busy, setBusy] = useState(false),
    [tick, refresh] = useState(0),
    [focusMode, focus] = useState(false);
  useEffect(() => {
    if (!focusMode) return;
    function exit() {
      if (!document.fullscreenElement) focus(false);
    }
    document.addEventListener("fullscreenchange", exit);
    return () => {
      document.removeEventListener("fullscreenchange", exit);
      if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
    };
  }, [focusMode]);
  const [requests] = useState(() => new Map());
  const [detail, setDetail] = useState(null);
  const close = useCallback(() => open(null), []);
  useEffect(() => {
    let local;
    try { local = JSON.parse(localStorage.getItem(key)); } catch { /* session only */ }
    const device = appearance(document.documentElement.dataset);
    const next = normalize({ ...local, theme: theme ?? local?.theme ?? device.theme,
      accent: accent ?? local?.accent ?? device.accent });
    applyAppearance(next);
    update(next);
    setReady(true);
    function sync(event) {
      if (event.key !== key + ":appearance") return;
      let data;
      try { data = JSON.parse(event.newValue); } catch { /* reset */ }
      const look = applyAppearance(data);
      update(old => ({ ...old, ...look }));
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key, theme, accent]);
  const save = useCallback(
    (changes) => {
      update((old) => normalize({ ...old, ...changes }));
      if (changes.theme || changes.accent) {
        const look = appearance({ theme: prefs.theme, accent: prefs.accent, ...changes });
        remember(look, user.id);
        try { localStorage.setItem(key + ":appearance", JSON.stringify(look)); } catch { /* session only */ }
      }
    },
    [key, user.id, prefs.theme, prefs.accent],
  );
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(key, JSON.stringify(prefs));
      } catch {
        toast("Preferences available for this session only.");
      }
  }, [key, prefs, ready]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => toast(""), 3300);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    close();
    focus(false);
  }, [path, close]);
  useEffect(() => {
    function keydown(e) {
      if (e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") focus(false);
      if (e.target.closest("input,textarea,select,[contenteditable=true]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("search");
      }
      if (e.key === "?") open("help");
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, []);
  useEffect(() => {
    const delay = prefs.refresh === "auto" ? 60000 : Number(prefs.refresh) * 1000;
    if (!delay) return;
    const timer = setInterval(() => {
      if (!document.hidden && navigator.onLine) refresh((i) => i + 1);
    }, delay);
    return () => clearInterval(timer);
  }, [prefs.refresh]);
  const reload = useCallback(() => {
    refresh((i) => i + 1);
    router.refresh();
  }, [router]);
  async function logout() {
    setBusy(true);
    try {
      await logoutUser();
      window.location.assign("/login");
    } catch {
      toast("Could not sign out. Try again.");
      setBusy(false);
    }
  }
  const context = useMemo(
    () => ({ requests, prefs, ready, user, save, toast, open, focus, focusMode, tick, reload, setDetail }),
    [requests, prefs, ready, user, save, focusMode, tick, reload],
  );
  const current = pages.find(([href]) => path === href || path.startsWith(href + "/"));
  const name = path === "/servers/add" ? "Add server" : detail?.path === path ? detail.name : null;
  const Icon = icons[prefs.theme];
  return (
    <Workspace.Provider value={context}>
      <IncidentProvider path={path}>
      <div
        className="cp"
        data-density={prefs.density}
        data-theme={prefs.theme}
        data-accent={prefs.accent}
        data-mini={prefs.collapsed}
        data-focus={focusMode}
      >
        <a href="#workspace-content" className="cp-skip">
          Skip to content
        </a>
        <aside className="cp-rail">
          <Rail path={path} small={prefs.collapsed} />
          <button
            className="cp-option"
            title="Keyboard shortcuts"
            aria-label="Keyboard shortcuts"
            onClick={() => open("help")}
          >
            <Command size={16} />
            <span>Shortcuts</span>
            <kbd aria-hidden="true">?</kbd>
          </button>
        </aside>
        <div className="min-w-0">
          <header className="cp-bar">
            <button className="cp-icon cp-menu" aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={panel === "drawer"} onClick={() => open("drawer")}>
              <Menu size={19} />
            </button>
            <button
              className="cp-icon cp-collapse"
              aria-label={prefs.collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => save({ collapsed: !prefs.collapsed })}
            >
              <PanelLeft size={18} />
            </button>
            <nav aria-label="Breadcrumb" className="cp-crumb" title={name || current?.[1]}>
              <Link href={current?.[0] || "/dashboard"}>{current?.[1]}</Link>
              {name && (
                <>
                  <ChevronRight size={14} />
                  <span>{name}</span>
                </>
              )}
            </nav>
            <button
              className="cp-search"
              aria-label="Search workspace"
              aria-keyshortcuts="Control+K Meta+K"
              onClick={() => open("search")}
            >
              <Search size={16} />
              <span>Search</span>
              <kbd aria-hidden="true" className="cp-key" />
            </button>
            <Status />
            <button
              className="cp-icon"
              aria-label="Quick add"
              title="Quick add"
              onClick={() => open("create")}
            >
              <Plus size={19} />
            </button>
            <EventBell open={() => open("notifications")} active={panel === "notifications"} close={close} />
            <button
              className="cp-icon cp-theme"
              aria-label="Appearance"
              aria-haspopup="dialog"
              title="Appearance"
              onClick={() => open("theme")}
            >
              <Icon size={17} />
            </button>
            <button
              className="cp-avatar"
              aria-label={
                "Profile menu · " +
                user.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()
              }
              onClick={() => open("profile")}
            >
              <span aria-hidden="true">
                {user.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            </button>
          </header>
          {focusMode && (
            <button className="cp-exit action action-secondary" onClick={() => focus(false)}>
              <X size={14} />
              Exit focus
            </button>
          )}
          <main id="workspace-content" tabIndex={-1}>
            {children}
          </main>
        </div>
        {panel && panel !== "notifications" && (
          <Dialog title={titles[panel]} drawer={panel === "drawer"} close={close}>
            {panel === "drawer" && (
              <div className="cp-mobile">
                <button className="cp-option" onClick={() => open("theme")}><Icon size={17} /> Appearance</button>
                <Rail path={path} close={close} />
              </div>
            )}
            {panel === "help" && <Shortcuts />}
            {panel === "theme" && <Appearance compact value={prefs} change={save} close={close} />}
            {panel === "profile" && (
              <>
                <strong>{user.name}</strong>
                <p className="text-muted mb-4">{user.email}</p>
                <Link className="cp-option" href="/settings" onClick={close}>
                  <Settings size={16} />
                  Settings
                </Link>
                <button className="cp-option" onClick={logout} disabled={busy}>
                  <LogOut size={16} />
                  Sign out
                </button>
              </>
            )}
            {["search", "create"].includes(panel) && <SearchPanel quick={panel === "create"} close={close} />}
          </Dialog>
        )}
        <div role="status" className="cp-toast">
          {message}
        </div>
      </div>
    </IncidentProvider>
    </Workspace.Provider>
  );
}
