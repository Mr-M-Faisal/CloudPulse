import mongoose from "mongoose";

const healthCheckSchema = new mongoose.Schema({
  monitorId: { type: mongoose.Schema.Types.ObjectId, ref: "Monitor", required: true },
  checkedAt: { type: Date, required: true },
  ok: { type: Boolean, required: true },
  statusCode: Number,
  latencyMs: Number,
  error: String,
}, { versionKey: false });

healthCheckSchema.index({ monitorId: 1, checkedAt: -1 });
healthCheckSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export const HealthCheck = mongoose.model("HealthCheck", healthCheckSchema);
