import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { unusualLoad } from "../src/services/baseline.js";
import { predict, score } from "../src/services/health.js";
import { probeEndpoint } from "../src/services/endpointProbe.js";
import { metricSchema } from "../src/validators/metricValidator.js";
import { classify, circuit, providerFailure, retry } from "../src/operations/policy.js";
import { jobs, track } from "../src/operations/runtime.js";

test("A-D G-H J-L chronological adaptive comparison excludes incident and future samples", () => {
  const now = new Date(135 * 60000);
  const data = Array.from({ length: 135 }, (_, i) => ({
    time: new Date(i * 60000), cpu: 20, memory: 20, disk: 50,
  }));
  const analyze = (rows, periods = []) => unusualLoad(rows, periods, now, "fixture");
  const changes = fn => data.map((row, i) => ({ ...row, ...fn(i) }));
  assert.deepEqual(analyze(data), []);
  assert.deepEqual(analyze(changes(i => ({ cpu: i === 134 ? 100 : 20 }))), []);
  const high = changes(i => ({ cpu: i >= 120 ? 75 : 20 }));
  const [finding] = analyze(high);
  assert.match(finding.evidence, /55.0 points/);
  assert.equal(analyze(changes(i => ({ memory: i < 120 ? 20 : 40 + i - 120 })))[0].key, "Memory above recent baseline");
  assert.deepEqual(analyze(high.filter((_, i) => i !== 124)), []);
  assert.deepEqual(analyze(high.map((row,i) => i === 126 ? high[125] : row)), []);
  assert.deepEqual(analyze(high.slice(-35)), []);
  assert.deepEqual(analyze(changes(i => ({ cpu: (i * 37) % 100 }))), []);
  assert.deepEqual(analyze(changes(i => ({ cpu: i % 60 < 30 ? 80 : 20 }))), []);
  assert.deepEqual(analyze(high, [{ openedAt: new Date(0), resolvedAt: now }]), []);
  assert.deepEqual(analyze([...high, { ...high[0], time: new Date(+now + 60000) }]), [finding]);
  const health = score(data.slice(-15), 15);
  assert.equal(health.score, 100);
  assert.equal(health.values.cpu, 20);
  assert.equal(score(data.slice(-9), 15).coverage, 0.6);
});

test("E-F disk forecast uses the chronological training window and suppresses cleanup", () => {
  const days = Array.from({ length: 7 }, (_, i) =>
    ({ count: 100, time: new Date(i * 86400000), capacity: 1000, maximum: 1000, free: 800 - 50 * i }));
  const result = predict(days.slice(0, 6));
  assert.equal(result.days, 11);
  assert.equal(result.free - result.growth, days[6].free);
  assert.equal(predict([...days.slice(0, 6), { ...days[6], free: 900 }]), null);
});

test("metric validator preserves zeros and rejects nonfinite or absent inputs", () => {
  const row = { serverId: "1".repeat(24), timestamp: new Date().toISOString(), cpuUsage: 0, memoryUsage: 0,
    diskUsage: 0, uptimeSeconds: 0, networkBytesSent: 0, networkBytesReceived: 0 };
  assert.equal(metricSchema.parse(row).cpuUsage, 0);
  for (const value of [undefined, null, -1, Infinity, NaN, 101])
    assert.equal(metricSchema.safeParse({ ...row, cpuUsage: value }).success, false);
});

test("local HTTP fixture checks expected code, redirect, interruption, delay and recovery", async t => {
  let hits = 0;
  const server = createServer(async (req, res) => {
    hits++;
    if (req.url === "/close") return res.destroy();
    if (req.url === "/slow") await sleep(40);
    res.writeHead(Number(req.url.slice(1)) || 200, { Location: "/200" }).end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const probe = (path, expectedStatus) => probeEndpoint({ url: "https://example.test/" + path, expectedStatus }, {
    lookup: async () => [{ address: "8.8.8.8", family: 4 }],
    request: async (url, _, signal) => (await fetch("http://127.0.0.1:" + server.address().port + url.pathname,
      { redirect: "manual", signal })).status,
  });
  assert.ok((await probe(204, 204)).ok);
  assert.equal((await probe(200, 204)).error, "unexpected_status");
  assert.equal((await probe(302)).ok, false);
  assert.equal(hits, 3);
  assert.equal((await probe("close")).error, "unreachable");
  assert.equal((await probe(503)).ok, false);
  assert.ok((await probe("slow")).latencyMs >= 35);
  assert.ok((await probe(200)).ok);
});

test("backoff bounds, cancellation during wait, deadline and half-open failure", async t => {
  t.mock.method(Math, "random", () => 0.5);
  let calls = 0;
  const waits = [];
  const fail = () => { calls++; throw { code: "ETIMEDOUT" }; };
  await assert.rejects(retry(fail, { attempts: 4, initial: 100, cap: 250, wait: async n => waits.push(n) }));
  assert.deepEqual(waits, [80,160,200]);
  const controller = new AbortController();
  const pending = retry(fail, { signal: controller.signal, initial: 1000 });
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  await assert.rejects(retry(fail, { deadline: 10, initial: 500 }));
  assert.equal(calls, 6);
  const first = providerFailure({}, { status: 503 }, 1000, 0);
  assert.equal(circuit(first, 1050), "HALF-OPEN");
  const second = providerFailure(first, { status: 503 }, 1000, 1050);
  assert.equal(circuit(second, 1051), "OPEN");
  assert.equal(second.failures, 2);
});

test("optional poller cools after three failures and verifies a successful probe", async t => {
  let now = 100, attempts = 0;
  t.mock.method(Date, "now", () => now);
  const run = track("qa", async () => { if (++attempts <= 3) throw { status: 503 }; }, { optional: true });
  await run(); await run(); await run(); await run();
  assert.equal(attempts, 3);
  now += 60001;
  await run();
  assert.equal(jobs.get("qa").state, "Healthy");
});

test("408 is a timeout, not invalid customer data", () => {
  assert.equal(classify({ providerStatus: 408 }), "CONNECTION_TIMEOUT");
});
