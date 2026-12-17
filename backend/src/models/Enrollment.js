import mongoose from "mongoose";

const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, required: true },
  server: { type: mongoose.Schema.Types.ObjectId, required: true },
  hash: { type: String, required: true, select: false, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

export const Enrollment = mongoose.model("Enrollment", schema);
