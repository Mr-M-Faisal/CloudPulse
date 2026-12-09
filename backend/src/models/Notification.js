import mongoose from "mongoose";

// The incident owns its outbox entries so transitions and email enqueueing are atomic.
export const notificationSchema = new mongoose.Schema({
  status: { type: String, enum: ["queued", "sending", "sent", "failed"], required: true },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: Date,
  sentAt: Date,
  leaseId: String,
}, { _id: false });
