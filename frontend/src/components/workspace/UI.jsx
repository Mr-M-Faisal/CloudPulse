"use client";
import { createContext, useContext, useLayoutEffect, useRef } from "react";
import { Download, Star, X } from "lucide-react";
import { csv, defaults, formatTime } from "./preferences.mjs";
export const Workspace = createContext({ prefs: defaults, tick: 0 });
export const useWorkspace = () => useContext(Workspace);
export function Dialog({ title, close, children, wide = false, drawer = false }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={"cp-dialog " + (drawer ? "cp-drawer" : wide ? "cp-wide" : "")}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header className="cp-row">
          <h2>{title}</h2>
          <button type="button" className="cp-icon" aria-label="Close dialog" onClick={close}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Pin({ resource, label }) {
  const { prefs, save } = useWorkspace();
  const on = prefs.pins.includes(resource);
  return (
    <button
      type="button"
      className="cp-icon"
      aria-label={"Favorite " + label}
      title={on ? "Remove favorite" : "Add favorite"}
      aria-pressed={on}
      onClick={() =>
        save({
          pins: on
            ? prefs.pins.filter((v) => v !== resource)
            : [resource, ...prefs.pins.filter((v) => v !== resource)],
        })
      }
    >
      <Star size={16} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function Export({ name, headers, rows, getRows, enabled = rows?.length }) {
  const { toast } = useWorkspace();
  return (
    <button
      type="button"
      className="cp-icon"
      title="Download CSV"
      disabled={!enabled}
      aria-label={"Export " + name + " CSV"}
      onClick={() => {
        const url = URL.createObjectURL(new Blob([csv(headers, getRows ? getRows() : rows)], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "cloudpulse-" + name.replace(/[^a-z0-9]+/gi, "-") + ".csv";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast("CSV download started");
      }}
    >
      <Download size={16} />
    </button>
  );
}
export function Stamp({ value }) {
  const { prefs, ready } = useWorkspace();
  return value ? (
    <time dateTime={value}>{formatTime(value, ready ? prefs : { ...prefs, zone: "UTC" })}</time>
  ) : (
    "—"
  );
}
export function Skeleton({ label = "Loading", large = false }) {
  return (
    <div role="status" className={"cp-skeleton " + (large ? "cp-tall" : "")}>
      <span className="sr-only">{label}</span>
      <i />
      <i />
      <i />
    </div>
  );
}
export function Confirm({ title, description, action, onConfirm, close }) {
  return (
    <Dialog title={title} close={close}>
      <p className="text-muted">{description}</p>
      <footer className="cp-tools justify-end mt-6">
        <button autoFocus className="action action-secondary" onClick={close}>
          Cancel
        </button>
        <button
          className="action cp-destructive"
          onClick={() => {
            close();
            onConfirm();
          }}
        >
          {action}
        </button>
      </footer>
    </Dialog>
  );
}
export function Tabs({ options, value, onChange, label }) {
  return (
    <div className="cp-tabs" role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>
          {text}
        </button>
      ))}
    </div>
  );
}
