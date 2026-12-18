import mongoose from "mongoose";
import { Incident } from "../models/Incident.js";
import { HttpError } from "../middleware/errorMiddleware.js";

const openSource = (sourceType, sourceId) => ({ sourceType, sourceId, status: "open" });
const queuedEmail = (now) => ({ status: "queued", attempts: 0, nextAttemptAt: now });

export async function openIncident({ sourceType, sourceId, emailEnabled, ...details }, now = new Date()) {
  try {
    await Incident.updateOne(openSource(sourceType, sourceId), {
      $setOnInsert: {
        ...details,
        openedAt: now,
        emailEnabled,
        ...(emailEnabled && { "notifications.opened": queuedEmail(now) }),
      },
    }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
}

export async function resolveIncident(sourceType, sourceId, resolution, { notify = true, now = new Date() } = {}) {
  const open = await Incident.findOne(openSource(sourceType, sourceId)).select("emailEnabled").lean();
  if (!open) return;

  await Incident.updateOne({ _id: open._id, status: "open" }, {
    $set: {
      status: "resolved", resolvedAt: now, resolution,
      ...(notify && open.emailEnabled && { "notifications.resolved": queuedEmail(now) }),
    },
  });
}

export function closeServerIncidents(serverId) {
  return Incident.updateMany({ serverId, status: "open" }, {
    $set: { status: "resolved", resolvedAt: new Date(), resolution: "Server registration removed." },
  });
}

export async function retryNotification(owner, id, event) {
  if (!mongoose.isObjectIdOrHexString(id) || !["opened", "resolved"].includes(event)) {
    throw new HttpError(400, "Invalid incident or event.");
  }
  const path = "notifications." + event;
  const now = new Date();
  const result = await Incident.updateOne({
    _id: id, owner, emailEnabled: true, status: event === "opened" ? "open" : "resolved",
    [path + ".status"]: "failed", [path + ".retriedAt"]: null,
    [path + ".reason"]: { $ne: "UNKNOWN_ACCEPTANCE" },
  }, {
    $set: { [path + ".status"]: "queued", [path + ".nextAttemptAt"]: now,
      [path + ".retriedAt"]: now },
  });
  if (!result.modifiedCount) throw new HttpError(404, "No eligible notification found.");
}

function publicIncident(incident) {
  const { _id, sourceType, sourceId, serverId, title, detail, status, openedAt, resolvedAt, resolution, acknowledgedAt, notifications } = incident;
  return {
    id: _id, sourceType, sourceId, serverId, title, detail, status, openedAt, resolvedAt, resolution, acknowledgedAt,
    retryableEmail: ["opened", "resolved"].find(event => {
      const entry = notifications?.[event];
      return status === (event === "opened" ? "open" : "resolved") && entry?.status === "failed"
        && !entry.retriedAt && entry.reason !== "UNKNOWN_ACCEPTANCE";
    }),
    emailStatus: { opened: notifications?.opened?.status, resolved: notifications?.resolved?.status },
  };
}

export async function listIncidents(owner, status) {
  const filter = { owner, ...(status && { status }) };
  const incidents = await Incident.find(filter).sort({ openedAt: -1, _id: -1 }).limit(100).lean();
  return incidents.map(publicIncident);
}

export async function acknowledgeIncident(owner, id) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(400, "Invalid incident ID.");

  const incident = await Incident.findOneAndUpdate({ _id: id, owner, acknowledgedAt: null }, {
    $set: { acknowledgedAt: new Date() },
  }, { returnDocument: "after" }).lean() ?? await Incident.findOne({ _id: id, owner }).lean();
  if (!incident) throw new HttpError(404, "Incident not found.");
  return publicIncident(incident);
}
