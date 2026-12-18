import mongoose from "mongoose";

const serverSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true },
  hostname: String,
  provider: String,
  detectedHostname: String,
  os: String,
  agentVersion: String,
  installedAt: Date,
  setupId: { type: mongoose.Schema.Types.ObjectId, select: false },
  setupState: String,
  setupExpiresAt: Date,
  pendingTokenHash: { type: String, select: false },
  status: { type: String, default: "pending", required: true },
  lastSampleAt: Date,
  lastSeenAt: { type: Date, default: null },
  agentTokenHash: { type: String, select: false },
}, { timestamps: true });

serverSchema.index({ owner: 1, createdAt: -1, _id: -1 });
serverSchema.index({ status: 1, lastSeenAt: 1 });

export const Server = mongoose.model("Server", serverSchema);
