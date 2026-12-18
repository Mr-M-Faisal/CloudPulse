import mongoose from "mongoose";
import { notificationSchema } from "./Notification.js";

const incidentSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  serverId: { type: mongoose.Schema.Types.ObjectId, ref: "Server" },
  sourceType: { type: String, enum: ["monitor", "threshold", "offline", "docker", "budget", "pipeline"], required: true },
  sourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  title: { type: String, required: true },
  detail: { type: String, required: true },
  status: { type: String, enum: ["open", "resolved"], default: "open" },
  openedAt: { type: Date, required: true },
  resolvedAt: Date,
  resolution: String,
  acknowledgedAt: Date,
  emailEnabled: { type: Boolean, default: false },
  notifications: {
    opened: notificationSchema,
    resolved: notificationSchema,
  },
}, { versionKey: false });

incidentSchema.index({ sourceType: 1, sourceId: 1 }, {
  unique: true,
  partialFilterExpression: { status: "open" },
});
incidentSchema.index({ owner: 1, openedAt: -1 });
// Match the filtered history's deterministic sort, including timestamp ties.
incidentSchema.index({ owner: 1, status: 1, openedAt: -1, _id: -1 });
incidentSchema.index({ serverId: 1, status: 1 });
incidentSchema.index({ "notifications.opened.nextAttemptAt": 1 }, { sparse: true });
incidentSchema.index({ "notifications.resolved.nextAttemptAt": 1 }, { sparse: true });

export const Incident = mongoose.model("Incident", incidentSchema);
