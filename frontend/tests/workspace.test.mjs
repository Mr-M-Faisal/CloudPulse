import { test } from "node:test";
import { buildChartSeries } from "../src/utils/metricSeries.js";
import assert from "node:assert/strict";
import { normalize, defaults, csv, formatTime } from "../src/components/workspace/preferences.mjs";
import { trace, summarize } from "../src/components/charts/stats.mjs";

test("Corrupt saved preferences fall back to a usable workspace", () => {
  const p = normalize({
    theme: "unsupported",
    order: ["fleet", "fleet", "invalid"],
    hidden: defaults.order,
    refresh: "0",
    pins: ["a", 1, "a"],
    read: null,
  });
  assert.equal(p.theme, "dark");
  assert.equal(p.refresh, "auto");
  assert.equal(p.order[0], "fleet");
  assert.equal(p.order.length, defaults.order.length);
  assert.deepEqual(p.hidden, []);
  assert.deepEqual(p.pins, ["a"]);
  assert.deepEqual(p.read, []);
});
test("CSV protects string formulas, retains numeric signs and escapes separators", () => {
  const result = csv(
    ["Title", "Value"],
    [
      [" @SUM(1,2)", -1],
      ['a"b', null],
      ["=1", 0],
    ],
  );
  assert.equal(result, '"Title","Value"\r\n"\' @SUM(1,2)","-1"\r\n"a""b",""\r\n"\'=1","0"');
});
test("Chart statistics preserve zero and skip gaps", () => {
  assert.deepEqual(summarize([{ x: 2 }, { x: null }, { x: 0 }, {}], "x"), {
    min: 0,
    max: 2,
    avg: 1,
    last: 0,
    count: 2,
  });
  assert.equal(summarize([{ x: null }], "x"), null);
});
test("Missing data begins a new path", () => {
  assert.equal(trace([{ x: 12 }, { x: null }, { x: 0 }, { x: 8 }], "x").replace(/[^ML]/g, ""), "MML");
});
test("UTC preference applies a consistent clock", () => {
  assert.equal(formatTime("2026-01-10T23:45:00Z", { zone: "UTC", clock: "24h" }, true), "23:45");
  assert.equal(formatTime("bad", defaults), "—");
});

test("reboot and monitoring gaps restart throughput baselines", () => {
  const points = [10, 11, 1, 2, 3, 4].map((uptimeSeconds, i) => {
    const timestamp = new Date((i + Number(i >= 4)) * 60000).toISOString();
    return { timestamp, sampleTime: timestamp, uptimeSeconds, networkBytesReceived: 60 * i };
  });
  const rows = buildChartSeries({ from: points[0].timestamp, to: points.at(-1).timestamp, bucketMinutes: 1, points });
  assert.deepEqual(rows.map(row => row.receiveRate), [null, 1, null, 1, null, null, 1]);
});

test("network rates distinguish missing counters, resets and zero traffic", () => {
  const points = [null, 20, 20, 2, 62].map((networkBytesSent, index) => {
    const timestamp = new Date(index * 60000).toISOString();
    return { networkBytesSent, uptimeSeconds: index * 60, timestamp, sampleTime: timestamp };
  });
  const series = buildChartSeries({ from: points[0].timestamp, to: points.at(-1).timestamp, bucketMinutes: 1, points });
  assert.deepEqual(series.map(row => row.transmitRate), [null, null, 0, null, 1]);
});
