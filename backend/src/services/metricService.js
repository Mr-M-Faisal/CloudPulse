import { HttpError } from "../middleware/errorMiddleware.js";
import { Metric } from "../models/Metric.js";
import { Server } from "../models/Server.js";
import { getServer } from "./serverService.js";

const dayMilliseconds = 86_400_000;
const futureSkewMilliseconds = 300_000;

export async function ingestMetric(agent, { serverId, timestamp, ...readings }, retentionDays) {
  const now = Date.now();
  const expiresAt = new Date(timestamp.getTime() + retentionDays * dayMilliseconds);
  if (expiresAt.getTime() <= now || timestamp.getTime() > now + futureSkewMilliseconds) {
    throw new HttpError(400, "Timestamp is outside the allowed collection window. Check the server clock.");
  }

  const identity = { serverId, timestamp };
  let result;
  try {
    result = await Metric.findOneAndUpdate(identity, {
      $setOnInsert: { ...readings, receivedAt: new Date(now), expiresAt },
    }, {
      upsert: true,
      returnDocument: "after",
      includeResultMetadata: true,
      runValidators: true,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;

    // Another ingest can win the unique index while this upsert is in flight.
    const saved = await Metric.findOne(identity);
    if (!saved) throw error;
    result = { value: saved, lastErrorObject: { updatedExisting: true } };
  }

  const { matchedCount } = await Server.updateOne(agent, {
    $max: { lastSeenAt: result.value.receivedAt },
    $set: { status: "online" },
  });
  if (!matchedCount) {
    throw new HttpError(401, "Invalid agent credentials.");
  }

  return !result.lastErrorObject.updatedExisting;
}

export async function listMetrics(userId, serverId, { from, before, limit }) {
  await getServer(userId, serverId);

  const filter = { serverId };
  if (from || before) {
    filter.timestamp = { ...(from && { $gte: from }), ...(before && { $lt: before }) };
  }

  const metrics = await Metric.find(filter)
    .select("-_id -expiresAt")
    .sort({ timestamp: -1 })
    .limit(limit + 1)
    .lean();
  const nextBefore = metrics.length > limit ? metrics[limit - 1].timestamp : null;
  return { metrics: metrics.slice(0, limit), nextBefore };
}
