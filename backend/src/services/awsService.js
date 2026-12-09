import { CloudWatchClient, GetMetricStatisticsCommand } from "@aws-sdk/client-cloudwatch";
import { HttpError } from "../middleware/errorMiddleware.js";

const ranges = {
  "1h": [3600, 300],
  "6h": [21600, 300],
  "24h": [86400, 300],
  "7d": [604800, 3600],
};

export function createCloudWatchService(env, client) {
  if (!env.AWS_CLOUDWATCH_ENABLED) return undefined;

  const bindings = new Map(Object.entries(env.AWS_CLOUDWATCH_BINDINGS));
  const cloudWatch = client ?? new CloudWatchClient({ region: env.AWS_REGION, maxAttempts: 2 });

  return {
    isEnabledFor(serverId) {
      return bindings.has(serverId);
    },
    async cpuHistory(serverId, range, end = new Date()) {
      const instanceId = bindings.get(serverId);
      if (!instanceId) return { available: false, points: [] };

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

      try {
        const { Datapoints = [] } = await cloudWatch.send(command, { abortSignal: AbortSignal.timeout(8000) });
        const points = Datapoints.filter(({ Timestamp, Average }) => Timestamp && Number.isFinite(Average))
          .sort((left, right) => left.Timestamp - right.Timestamp)
          .map(({ Timestamp, Average }) => ({ timestamp: Timestamp, cpuUsage: Average }));
        return { available: true, periodSeconds, points };
      } catch {
        throw new HttpError(503, "CloudWatch could not return EC2 metrics.");
      }
    },
    close() {
      cloudWatch.destroy();
    },
  };
}
