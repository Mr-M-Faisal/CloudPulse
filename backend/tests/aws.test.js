import assert from "node:assert/strict";
import { test } from "node:test";
import { loadEnv } from "../src/config/env.js";
import { createCloudWatchService } from "../src/services/awsService.js";

const defaults = {
  MONGODB_URI: "mongodb://127.0.0.1:27017/cloudpulse",
  JWT_SECRET: "a".repeat(40),
};
const serverId = "2".repeat(24);
const instanceId = "i-0123456789abcdef0";

test("CloudWatch is opt-in and enabled configuration requires reviewed bindings and a region", () => {
  assert.equal(createCloudWatchService(loadEnv(defaults)), undefined);
  assert.throws(() => loadEnv({ ...defaults, AWS_CLOUDWATCH_ENABLED: "true" }), /AWS_REGION/);
  assert.throws(() => loadEnv({ ...defaults, AWS_CLOUDWATCH_BINDINGS: "invalid-json" }), /AWS_CLOUDWATCH_BINDINGS/);
  assert.throws(() => loadEnv({ ...defaults, AWS_CLOUDWATCH_BINDINGS: '{"not-a-server":"i-0123456789abcdef0"}' }), /AWS_CLOUDWATCH_BINDINGS/);
});

test("CloudWatch requests only the bound EC2 CPU metric and returns ordered observations", async () => {
  const end = new Date("2026-01-05T12:00:00.000Z");
  const earlier = new Date("2026-01-05T11:45:00.000Z");
  const later = new Date("2026-01-05T11:50:00.000Z");
  let calls = 0;
  const client = {
    async send(command, options) {
      calls++;
      assert.ok(options.abortSignal);
      assert.deepEqual(command.input, {
        Namespace: "AWS/EC2",
        MetricName: "CPUUtilization",
        Dimensions: [{ Name: "InstanceId", Value: instanceId }],
        StartTime: new Date("2026-01-05T11:00:00.000Z"),
        EndTime: end,
        Period: 300,
        Statistics: ["Average"],
        Unit: "Percent",
      });
      return { Datapoints: [{ Timestamp: later, Average: 51 }, { Timestamp: earlier, Average: 36 }] };
    },
  };
  const env = loadEnv({
    ...defaults,
    AWS_CLOUDWATCH_ENABLED: "true",
    AWS_REGION: "us-east-1",
    AWS_CLOUDWATCH_BINDINGS: JSON.stringify({ [serverId]: instanceId }),
  });
  const cloudWatch = createCloudWatchService(env, client);
  assert.equal(cloudWatch.isEnabledFor(serverId), true);
  assert.deepEqual(await cloudWatch.cpuHistory("3".repeat(24), "1h", end), { available: false, points: [] });
  assert.equal(calls, 0);
  assert.deepEqual(await cloudWatch.cpuHistory(serverId, "1h", end), {
    available: true, periodSeconds: 300,
    points: [{ timestamp: earlier, cpuUsage: 36 }, { timestamp: later, cpuUsage: 51 }],
  });
  assert.equal(calls, 1);
});
