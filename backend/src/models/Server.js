import mongoose from "mongoose";

const serverSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true },
  hostname: { type: String, required: true },
  status: { type: String, default: "pending", required: true },
  lastSeenAt: { type: Date, default: null },
  agentTokenHash: { type: String, required: true, select: false },
}, { timestamps: true });

serverSchema.index({ owner: 1, createdAt: -1, _id: -1 });
serverSchema.index({ status: 1, lastSeenAt: 1 });

export const Server = mongoose.model("Server", serverSchema);
