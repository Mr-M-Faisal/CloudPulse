import { test } from "node:test";
import assert from "node:assert/strict";
import { unusualLoad } from "../src/services/baseline.js";

test("only sustained changes with adequate clean history produce advice", () => {
  const now = new Date(135 * 60000);
  const rows = Array.from({ length: 135 }, (_, i) =>
    ({ time: new Date(i * 60000), cpu: i < 120 ? 0 : 75, memory: 50 }));
  const evaluate = (data, periods = []) => unusualLoad(data, periods, now, "fixture");
  assert.equal(evaluate(rows).length, 1);
  assert.match(evaluate(rows)[0].evidence, /120\/120/);
  assert.deepEqual(evaluate(rows.slice(31)), []);
  assert.deepEqual(evaluate(rows.slice(0, -1)), []);
  assert.deepEqual(evaluate(rows, [{ openedAt: new Date(0), resolvedAt: now }]), []);
  rows.at(-1).cpu = 0;
  assert.deepEqual(evaluate(rows), []);
});
