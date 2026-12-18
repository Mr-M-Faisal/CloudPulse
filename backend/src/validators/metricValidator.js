import { z } from "zod";

const percentage = z.number().min(0).max(100);
const counter = z.int().nonnegative();
const timestamp = z.iso.datetime({ offset: true }).transform((value) => new Date(value)).pipe(z.date());

export const metricSchema = z.strictObject({
  serverId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid server ID."),
  timestamp,
  cpuUsage: percentage,
  memoryUsage: percentage,
  diskTotal: counter.optional(), diskFree: counter.optional(),
  diskUsage: percentage,
  networkBytesSent: counter,
  networkBytesReceived: counter,
  uptimeSeconds: counter,
  agentVersion: z.string().regex(/^\d+\.\d+\.\d+$/).max(30).optional(),
  hostname: z.string().trim().min(1).max(253).optional(),
  os: z.string().trim().min(1).max(200).optional(),
}).refine(({diskTotal,diskFree}) => diskFree == null || (diskTotal > 0 && diskFree <= diskTotal), {
  message: "Free space requires a valid total disk capacity.",
});

export const metricHistorySchema = z.object({
  from: timestamp.optional(),
  before: timestamp.optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(1000)).default(100),
}).refine(({ from, before }) => !from || !before || from < before, {
  message: "The from timestamp must be earlier than before.",
});

export const metricChartSchema = z.object({
  range: z.enum(["1h", "6h", "24h", "7d"]).default("1h"),
});
