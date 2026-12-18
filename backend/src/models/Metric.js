import mongoose from "mongoose";

const metricSchema = new mongoose.Schema({
  serverId: { type: mongoose.Schema.Types.ObjectId, ref: "Server", required: true },
  timestamp: { type: Date, required: true },
  receivedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  cpuUsage: { type: Number, required: true, min: 0, max: 100 },
  memoryUsage: { type: Number, required: true, min: 0, max: 100 },
  diskTotal: Number, diskFree: Number,
  diskUsage: { type: Number, required: true, min: 0, max: 100 },
  networkBytesSent: { type: Number, required: true, min: 0 },
  networkBytesReceived: { type: Number, required: true, min: 0 },
  uptimeSeconds: { type: Number, required: true, min: 0 },
  agentVersion: String,
  hostname: String,
  os: String,
}, { versionKey: false });

metricSchema.index({ serverId: 1, timestamp: -1 }, { unique: true });
metricSchema.index({ serverId: 1, receivedAt: -1, _id: -1 });
metricSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Metric = mongoose.model("Metric", metricSchema);
