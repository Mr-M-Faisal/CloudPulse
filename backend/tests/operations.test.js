import assert from "node:assert/strict";
import { test } from "node:test";
import { retry, classify, providerFailure, circuit, retryAfter } from "../src/operations/policy.js";
import { journal, track, jobs, pressureGate } from "../src/operations/runtime.js";

test("transient startup recovers, exhausted and permanent errors stop, cancellation wins", async () => {
  const down = Object.assign(new Error(), { name: "MongoServerSelectionError" });
  let calls = 0;
  const waits = [];
  const options = { wait: async ms => waits.push(ms) };
  await retry(async () => { if (++calls < 3) throw down; }, options);
  assert.equal(calls, 3);
  assert.equal(waits.length, 2);
  calls = 0;
  await assert.rejects(retry(async () => { calls++; throw down; }, options));
  assert.equal(calls, 3);
  await assert.rejects(retry(async () => { calls++; throw { status: 401 }; }, options));
  assert.equal(calls, 4);
  await assert.rejects(retry(async () => { calls++; }, { signal: AbortSignal.abort() }));
  assert.equal(calls, 4);
  assert.equal(classify({ code: 11000 }), "DATA_INTEGRITY_CONFLICT");
});

test("provider cooldown, single probe eligibility, scoped denial and retry floors", () => {
  const failure = providerFailure({}, { name: "ThrottlingException", retryMs: 10000 }, 100, 0);
  assert.equal(circuit(failure, 9999), "OPEN");
  assert.equal(circuit(failure, 10000), "HALF-OPEN");
  assert.equal(circuit({}), "CLOSED");
  assert.equal(providerFailure({}, { providerStatus: 401 }, 10).blocked, true);
  assert.equal(providerFailure({ failures: 4 }, {}, 10).blocked, true);
  assert.equal(retryAfter("20"), 20000);
  assert.equal(retryAfter(new Date(30000).toUTCString(), 0), 30000);
});

test("job overlap suppressed, escalation and verified recovery", async () => {
  let calls = 0;
  const run = track("fixture", async () => { if (++calls <= 3) throw new Error("private"); });
  await Promise.all([run(), run()]);
  assert.equal(calls, 1);
  await run(); await run();
  assert.equal(jobs.get("fixture").failures, 3);
  await run();
  assert.equal(jobs.get("fixture").state, "Healthy");
  const pressure = pressureGate();
  assert.deepEqual([true,true,true,false,false,false].map(pressure), [false,false,true,true,true,false]);
});

test("history groups repetitions, caps memory and tolerates log failure", t => {
  const warning = t.mock.method(console, "warn", () => {});
  const evidence = journal(() => { throw Error("offline"); });
  evidence.transition("db", "Detected", "NETWORK_ERROR", 10);
  evidence.transition("db", "Recovered", "NETWORK_ERROR", 30);
  assert.equal(evidence.history.values().next().value.meanMs, 20);
  assert.equal(warning.mock.callCount(), 2);
  for (let i = 0; i < 101; i++) evidence.transition("job" + i, "Detected", "NETWORK_ERROR");
  assert.equal(evidence.history.size, 100);
});
