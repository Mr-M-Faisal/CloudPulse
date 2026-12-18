"use client";

import { Check, Circle, Monitor, Moon, Sun, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { accents, modes, initial, appearance, applyAppearance, remember, storageKey } from "./appearance.mjs";

export const icons = { dark: Moon, light: Sun, amoled: Circle, system: Monitor };

export function Appearance({ value, change, compact = false, close }) {
  return (
    <div className="look">
      <fieldset>
        <legend>Appearance mode</legend>
        <div className={compact ? "look-modes compact" : "look-modes"}>
          {Object.entries(modes).map(([mode, name]) => {
            const Icon = icons[mode];
            const selected = value.theme === mode;
            return (
              <button
                key={mode}
                type="button"
                title={name}
                aria-pressed={selected}
                onClick={() => {
                  change({ theme: mode });
                  close?.();
                }}
              >
                {!compact && (
                  <span
                    className="look-preview"
                    data-theme={mode}
                    data-accent={value.accent}
                    aria-hidden="true"
                  >
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                )}
                <span>
                  <Icon size={16} aria-hidden="true" />
                  {name}
                  {selected && <Check size={14} aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>Accent color</legend>
        <div className="look-colors">
          {Object.entries(accents).map(([id, [name, color]]) => (
            <button
              type="button"
              key={id}
              title={name}
              aria-label={name}
              aria-pressed={value.accent === id}
              onClick={() => change({ accent: id })}
            >
              <span style={{ backgroundColor: color }}>
                {value.accent === id && <Check size={17} strokeWidth={3} aria-hidden="true" />}
              </span>
            </button>
          ))}
        </div>
        <div className="look-footer">
          <span aria-live="polite">{accents[value.accent][0]}</span>
          <button type="button" onClick={() => change(initial)}>
            Reset to default
          </button>
        </div>
      </fieldset>
    </div>
  );
}

export default function PublicAppearance() {
  const dialog = useRef(null);
  const opener = useRef(null);
  const [value, set] = useState(null);
  useEffect(() => {
    const sync = (event) => {
      if (event.key !== storageKey && event.key !== null) return;
      let data;
      try {
        data = JSON.parse(event.newValue);
      } catch {
        /* reset */
      }
      set(applyAppearance(data));
    };
    set(appearance(document.documentElement.dataset));
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const Icon = icons[value?.theme ?? initial.theme];
  const close = () => dialog.current.close();
  return (
    <>
      <button
        disabled={!value}
        ref={opener}
        type="button"
        title="Appearance"
        aria-label="Appearance"
        aria-haspopup="dialog"
        className="look-trigger"
        onClick={() => dialog.current.showModal()}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
      <dialog
        className="look-dialog"
        ref={dialog}
        aria-label="Appearance"
        onClose={() => opener.current?.focus({ preventScroll: true })}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <div>
          <div className="look-footer">
            <h2>Appearance</h2>
            <button type="button" aria-label="Close appearance" onClick={close}>
              <X size={19} />
            </button>
          </div>
          <Appearance
            compact
            value={value ?? initial}
            change={(patch) => {
              const next = { ...value, ...patch };
              remember(next);
              set(next);
            }}
          />
        </div>
      </dialog>
    </>
  );
}
