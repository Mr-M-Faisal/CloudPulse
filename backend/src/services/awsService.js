import { CloudWatchClient, GetMetricStatisticsCommand } from "@aws-sdk/client-cloudwatch";
import { providerFailure, circuit } from "../operations/policy.js";
import { ops } from "../operations/runtime.js";
import { HttpError } from "../middleware/errorMiddleware.js";

const ranges = {
  "1h": [3600, 300],
  "6h": [21600, 300],
  "24h": [86400, 300],
  "7d": [604800, 3600],
};

export function createCloudWatchService(env, client, clock = Date.now) {
  if (!env.AWS_CLOUDWATCH_ENABLED) return undefined;

  const bindings = new Map(Object.entries(env.AWS_CLOUDWATCH_BINDINGS));
  const cache = new Map();
  const breakers = new Map();
  const active = new Set();
  const cloudWatch = client ?? new CloudWatchClient({ region: env.AWS_REGION, maxAttempts: 2 });

  return {
    isEnabledFor(serverId) {
      return bindings.has(serverId);
    },
    async cpuHistory(serverId, range, end = new Date()) {
      const instanceId = bindings.get(serverId);
      if (!instanceId) return { available: false, points: [] };

      const key = serverId + ":" + range;
      const now = clock();
      for (const [id, row] of cache) if (row.expires <= now) cache.delete(id);
      if (cache.has(key)) return cache.get(key).result;
      const state = breakers.get(serverId);
      if ((state && circuit(state, now) === "OPEN") || active.has(serverId) || active.size >= 4) {
        throw new HttpError(503, "CloudWatch is cooling down or busy. Try later.");
      }
      const [seconds, periodSeconds] = ranges[range];
      const command = new GetMetricStatisticsCommand({
        Namespace: "AWS/EC2",
        MetricName: "CPUUtilization",
        Dimensions: [{ Name: "InstanceId", Value: instanceId }],
        StartTime: new Date(end.getTime() - seconds * 1000),
        EndTime: end,
        Period: periodSeconds,
        Statistics: ["Average"],
        Unit: "Percent",
      });

      active.add(serverId);
      try {
        const { Datapoints = [] } = await cloudWatch.send(command, { abortSignal: AbortSignal.timeout(8000) });
        const points = Datapoints.filter(({ Timestamp, Average }) => Timestamp && Number.isFinite(Average))
          .sort((left, right) => left.Timestamp - right.Timestamp)
          .map(({ Timestamp, Average }) => ({ timestamp: Timestamp, cpuUsage: Average }));
        const result = { available: true, periodSeconds, points };
        if (cache.size >= 64) cache.delete(cache.keys().next().value);
        cache.set(key, { expires: clock() + 30000, result });
        if (breakers.delete(serverId)) ops.log({ event: "cloudwatch_recovered" });
        return result;
      } catch (error) {
        const failure = providerFailure(state || {}, error, 30000, clock());
        breakers.set(serverId, failure);
        ops.log({ event: "cloudwatch_failed", category: failure.category, level: failure.blocked ? "error" : "warn" });
        throw new HttpError(503, failure.blocked ? "CloudWatch paused. Ask the operator to verify access." :
          "CloudWatch could not return EC2 metrics.");
      } finally {
        active.delete(serverId);
      }
    },
    close() {
      cache.clear();
      breakers.clear();
      cloudWatch.destroy();
    },
  };
}
