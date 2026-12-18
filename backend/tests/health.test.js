import test from "node:test";
import assert from "node:assert/strict";
import { analyze, classification, predict, score } from "../src/services/health.js";
const now = new Date("2026-01-01T12:00:00Z");
const samples = Array.from({ length: 15 }, (_, i) => ({
  time: +now - (15 - i) * 60000,
  cpu: 30,
  memory: 40,
  disk: 50,
}));
test("health coverage, optional categories and spike tolerance", () => {
  const good = score(samples, 15);
  assert.equal(good.score, 100);
  assert.deepEqual(good, score(samples, 15, { state: "disabled" }));
  assert.equal(score(samples.slice(0, 2), 15).score, null);
  assert.equal(score(samples, 15, { state: "ok", items: [{ health: "unhealthy" }] }).score, 90);
  assert.equal(
    score(
      samples.map((s) => ({ ...s, cpu: 100, memory: 100, disk: 100 })),
      15,
    ).state,
    "Critical",
  );
  assert.ok(score([{ ...samples[0], cpu: 100 }, ...samples.slice(1)], 15).score >= 95);
  assert.deepEqual([90, 75, 60, 40, 39].map(classification), [
    "Excellent",
    "Healthy",
    "Needs attention",
    "Warning",
    "Critical",
  ]);
});
test("offline, pending and stale override score", () => {
  for (const server of [
    {},
    { lastSeenAt: now, status: "offline" },
    { status: "revoked" },
    { lastSeenAt: +now - 500000 },
  ])
    assert.equal(analyze(server, samples, null, now).score, null);
  assert.equal(analyze({ lastSeenAt: now }, samples, null, now).score, 100);
});
test("capacity suppresses cleanup, constant, unstable and changed disks", () => {
  const days = Array.from({ length: 7 }, (_, i) => ({
    time: i * 86400000,
    free: 500 - i * 10,
    count: 500,
    capacity: 1000,
    maximum: 1000,
  }));
  assert.equal(predict(days).days, 44);
  for (const records of [
    days.slice(0, 3),
    days.map((d) => ({ ...d, free: 400 })),
    days.map((d) => ({ ...d, capacity: 0 })),
    [...days.slice(0, 6), { ...days[6], free: 900 }],
    [...days.slice(0, 6), { ...days[6], maximum: 2000 }],
  ])
    assert.equal(predict(records), null);
});
