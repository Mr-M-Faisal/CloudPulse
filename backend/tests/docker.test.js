import test from "node:test";
import assert from "node:assert/strict";
import { compute } from "../src/routes/docker.js";
test("docker counters respect multicore, missing limits, resets and recreation", () => {
  const prev = { id: "a", cpuTotal: 100, systemTotal: 500, rx: 50 };
  const row = { id: "a", cores: 4, cpuTotal: 200, systemTotal: 700, rx: 90, memory: 20 };
  const reading = compute(row, prev, 10);
  assert.equal(reading.cpu, 200);
  assert.equal(reading.rxRate, 4);
  assert.equal(reading.percent, undefined);
  assert.equal(compute({ ...row, limit: 40 }, prev, 10).percent, 50);
  assert.equal(compute({ ...row, id: "b" }, prev, 10).cpu, undefined);
  assert.equal(compute({ ...row, rx: 0 }, prev, 10).rxRate, undefined);
});
