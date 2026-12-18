import { Run, Project } from "../routes/deliveries.js";
import mongoose from "mongoose";
import { HttpError } from "../middleware/errorMiddleware.js";
import { Metric } from "../models/Metric.js";
import { Server } from "../models/Server.js";
import { ownerQuery } from "./serverService.js";

const dayMilliseconds = 86_400_000;
const futureSkewMilliseconds = 300_000;
const minuteMilliseconds = 60_000;
const chartRanges = {
  "1h": { minutes: 60, bucketMinutes: 1 },
  "6h": { minutes: 360, bucketMinutes: 5 },
  "24h": { minutes: 1440, bucketMinutes: 15 },
  "7d": { minutes: 10080, bucketMinutes: 60 },
};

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

  const stored = !result.lastErrorObject.updatedExisting;
  // A concurrent first delivery may already have promoted this same key.
  const credential = !stored && agent.pendingTokenHash
    ? { _id: agent._id, $or: [{ pendingTokenHash: agent.pendingTokenHash }, { agentTokenHash: agent.pendingTokenHash }] }
    : agent;
  // First delivery with a replacement credential must still complete enrollment.
  // Compare and write atomically. A delayed packet belongs in history only.
  const current = {
    ...credential, $or: [{ lastSampleAt: null, lastSeenAt: null }, { lastSampleAt: { $lt: timestamp } }],
  };
  const projection = { owner: 1, lastSeenAt: 1, updatedAt: 1 };
  const promote = agent.pendingTokenHash ? {
    agentTokenHash: agent.pendingTokenHash, installedAt: new Date(now), setupState: "connected",
  } : {};
  const clearPending = agent.pendingTokenHash ? { $unset: { pendingTokenHash: 1, setupId: 1, setupExpiresAt: 1 } } : {};
  const update = {
    $max: { lastSeenAt: result.value.receivedAt, lastSampleAt: timestamp },
    $set: {
      status: "online",
      detectedHostname: readings.hostname,
      os: readings.os,
      ...(readings.agentVersion && { agentVersion: readings.agentVersion }),
      ...promote,
      ...(agent.pendingTokenHash && !readings.agentVersion && { agentVersion: "unknown" }),
    },
    ...clearPending,
  };
  const options = { projection, returnDocument: "after" };
  let server = stored ? await Server.findOneAndUpdate(current, update, options).lean()
    : await Server.findOne(credential, projection).lean();
  if (!server && stored) {
    // Only legacy rows with a heartbeat lack a watermark. Use indexed history
    // once and recheck the credential and watermark at write time.
    const legacy = { ...credential, lastSampleAt: null, lastSeenAt: { $ne: null } };
    if (await Server.exists(legacy)) {
      const latest = await Metric.findOne({ serverId }).sort({ timestamp: -1 }).select("timestamp").lean();
      if (latest && latest.timestamp > timestamp) {
        await Server.updateOne(legacy, { $set: { lastSampleAt: latest.timestamp } }, { timestamps: false });
      } else {
        server = await Server.findOneAndUpdate(legacy, update, options).lean();
      }
    }
    if (!server) {
      const historical = { ...credential, lastSampleAt: { $gte: timestamp } };
      const valid = agent.pendingTokenHash
        ? await Server.updateOne(historical, { $set: promote, ...clearPending }).then(r => r.matchedCount)
        : await Server.exists(historical);
      if (valid) return { stored, historical: true };
    }
  }
  if (!server) {
    throw new HttpError(401, "Invalid agent credentials.");
  }

  const { _id, expiresAt: _expiry, ...reading } = result.value.toObject();
  return {
    stored,
    ownerId: server.owner.toString(),
    reading: { ...reading, lastSeenAt: server.lastSeenAt, statusUpdatedAt: server.updatedAt },
  };
}

async function requireServer(userId, serverId) {
  if (!await Server.exists(ownerQuery(userId, serverId))) throw new HttpError(404, "Server not found.");
}

export async function listMetrics(userId, serverId, { from, before, limit }) {
  await requireServer(userId, serverId);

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

export async function getMetricChart(userId, serverId, range) {
  await requireServer(userId, serverId);
  const { minutes, bucketMinutes } = chartRanges[range];
  const to = new Date();
  const from = new Date(to.getTime() - minutes * minuteMilliseconds);
  const metricServerId = new mongoose.Types.ObjectId(serverId);

  const [points, latest, projects] = await Promise.all([
    Metric.aggregate([
      { $match: { serverId: metricServerId, timestamp: { $gte: from, $lte: to } } },
      { $sort: { timestamp: 1 } },
      { $group: {
        _id: { $dateTrunc: { date: "$timestamp", unit: "minute", binSize: bucketMinutes } },
        sampleTime: { $last: "$timestamp" },
        cpuUsage: { $avg: "$cpuUsage" },
        memoryUsage: { $avg: "$memoryUsage" },
        diskUsage: { $avg: "$diskUsage" },
        networkBytesSent: { $last: "$networkBytesSent" },
        networkBytesReceived: { $last: "$networkBytesReceived" },
        uptimeSeconds: { $last: "$uptimeSeconds" },
      } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, timestamp: "$_id", sampleTime: 1, cpuUsage: 1, memoryUsage: 1, diskUsage: 1, networkBytesSent: 1, networkBytesReceived: 1, uptimeSeconds: 1 } },
    ]).option({ maxTimeMS: 8000 }),
    Metric.findOne({ serverId: metricServerId }).select("-_id -expiresAt").sort({ timestamp: -1 }).lean(),
    Project.find({ owner: userId, servers: serverId }).distinct("_id"),
  ]);

  const markers = projects.length ? await Run.find({
    owner: userId, project: { $in: projects }, kind: "deployment",
    status: "successful", end: { $gte: from, $lte: to },
  }).sort({ end: -1 }).limit(30).select("end").lean() : [];
  return { from, to, bucketMinutes, points, latest, markers };
}
