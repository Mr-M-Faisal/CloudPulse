"use client";
import { ArrowUp, ArrowDown } from "lucide-react";
import { useWorkspace } from "./UI";
import { choices, widgets, defaults } from "./preferences.mjs";
const labels = {
  theme: "Theme",
  density: "Density",
  range: "Default chart window",
  refresh: "Summary refresh",
  zone: "Timezone",
  clock: "Clock",
  units: "Network units",
};
const names = {
  auto: "Automatic",
  manual: "Manual",
  30: "30 seconds",
  60: "1 minute",
  300: "5 minutes",
  binary: "Binary · KiB/s",
  decimal: "Decimal · kB/s",
};
export function Preferences({ fields = Object.keys(labels) }) {
  const { prefs, save } = useWorkspace();
  return (
    <div className="grid sm:grid-cols-2 gap-4">
      {fields.map((k) => (
        <label className="field" key={k}>
          {labels[k]}
          <select value={prefs[k]} onChange={(e) => save({ [k]: e.target.value })}>
            {choices[k].map((o) => (
              <option key={o} value={o}>
                {names[o] || o[0].toUpperCase() + o.slice(1)}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
export default function Customize() {
  const {
    prefs: { order, hidden },
    save,
  } = useWorkspace();
  function swap(i, dir) {
    const a = [...order];
    [a[i], a[i + dir]] = [a[i + dir], a[i]];
    save({ order: a });
  }
  return (
    <div className="cp-stack">
      <Preferences fields={["density", "range"]} />
      <ul>
        {order.map((key, i) => (
          <li className="cp-row border-b border-line py-1" key={key}>
            <label>
              <input
                type="checkbox"
                checked={!hidden.includes(key)}
                disabled={hidden.length === order.length - 1 && !hidden.includes(key)}
                onChange={(e) =>
                  save({ hidden: e.target.checked ? hidden.filter((v) => v !== key) : [...hidden, key] })
                }
              />{" "}
              {widgets[key]}
            </label>
            <div>
              <button
                className="cp-icon"
                disabled={!i}
                aria-label={"Move " + widgets[key] + " up"}
                onClick={() => swap(i, -1)}
              >
                <ArrowUp size={15} />
              </button>
              <button
                className="cp-icon"
                disabled={i === order.length - 1}
                aria-label={"Move " + widgets[key] + " down"}
                onClick={() => swap(i, 1)}
              >
                <ArrowDown size={15} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="cp-row">
        <p className="text-muted">Saved on this browser. Empty optional widgets may stay hidden.</p>
        <button
          className="text-brand"
          onClick={() => save({ order: defaults.order, hidden: defaults.hidden })}
        >
          Restore default layout
        </button>
      </div>
    </div>
  );
}
