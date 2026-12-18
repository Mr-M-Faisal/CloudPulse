import mongoose from "mongoose";

export const metricLabels = {
  cpuUsage: "CPU usage",
  memoryUsage: "Memory usage",
  diskUsage: "Disk usage",
};

const ruleSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  serverId: { type: mongoose.Schema.Types.ObjectId, ref: "Server", required: true },
  name: { type: String, required: true },
  metric: { type: String, enum: Object.keys(metricLabels), required: true },
  threshold: { type: Number, required: true },
  consecutiveReadings: { type: Number, required: true },
  emailEnabled: { type: Boolean, default: false },
  enabled: { type: Boolean, default: true },
  evaluationStartedAt: { type: Date, required: true },
  evaluatedAt: Date,
  evaluatedSampleAt: Date,
  evaluatedMetricId: mongoose.Schema.Types.ObjectId,
  breachCount: { type: Number, default: 0 },
  evaluationLeaseId: String,
  evaluationLeaseUntil: Date,
}, { timestamps: true });

ruleSchema.index({ owner: 1, createdAt: -1 });
ruleSchema.index({ serverId: 1 });

export const AlertRule = mongoose.model("AlertRule", ruleSchema);
