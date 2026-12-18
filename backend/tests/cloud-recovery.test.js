import { test } from "node:test";
import assert from "node:assert/strict";
import { createCloudWatchService } from "../src/services/awsService.js";

test("CloudWatch uses fresh cache, isolates throttling and admits one recovery probe", async () => {
  let calls = 0, now = 0;
  const service = createCloudWatchService({
    AWS_CLOUDWATCH_ENABLED: true, AWS_CLOUDWATCH_BINDINGS: { a: "first", b: "second" },
  }, {
    async send() {
      if (++calls === 2) throw { name: "ThrottlingException", $response: { headers: { "retry-after": "90" } } };
      return { Datapoints: [] };
    },
    destroy() {},
  }, () => now);
  const read = (id = "a") => service.cpuHistory(id, "1h");
  await read(); await read();
  assert.equal(calls, 1);
  now = 30001;
  await assert.rejects(read(), { status: 503 });
  now += 89999;
  await assert.rejects(read(), /cooling/);
  await read("b");
  assert.equal(calls, 3);
  now++;
  const attempts = await Promise.allSettled([read(), read()]);
  assert.equal(attempts.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(calls, 4);
  service.close();
});
