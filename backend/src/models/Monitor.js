import mongoose from "mongoose";

const monitorSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true },
  url: { type: String, required: true },
  intervalSeconds: { type: Number, required: true },
  failureThreshold: { type: Number, required: true },
  expectedStatus: { type: Number, default: null },
  emailEnabled: { type: Boolean, default: false },
  enabled: { type: Boolean, default: true },
  status: { type: String, enum: ["pending", "up", "down"], default: "pending" },
  consecutiveFailures: { type: Number, default: 0 },
  nextCheckAt: { type: Date, required: true },
  lastCheckedAt: Date,
  lastStatusCode: Number,
  lastLatencyMs: Number,
  lastError: String,
  leaseId: String,
}, { timestamps: true });

monitorSchema.index({ owner: 1, createdAt: -1 });
monitorSchema.index({ enabled: 1, nextCheckAt: 1 });

export const Monitor = mongoose.model("Monitor", monitorSchema);
