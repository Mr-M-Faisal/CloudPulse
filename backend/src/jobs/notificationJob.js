import { ops } from "../operations/runtime.js";
import { randomUUID } from "node:crypto";
import { Incident } from "../models/Incident.js";

const maxAttempts = 5;
const leaseMs = 60_000;

async function deliverNext(event, send) {
  const now = new Date();
  const path = `notifications.${event}`;
  const leaseId = randomUUID();
  const incident = await Incident.findOneAndUpdate({
    [`${path}.nextAttemptAt`]: { $lte: now },
    [`${path}.status`]: { $in: ["queued", "sending"] },
    $or: [
      { [`${path}.attempts`]: { $lt: maxAttempts }, [`${path}.retriedAt`]: null },
      { [`${path}.status`]: "queued", [`${path}.retriedAt`]: { $type: "date" } },
    ],
    ...(event === "resolved" && { "notifications.opened.status": { $nin: ["queued", "sending"] } }),
  }, {
    $set: {
      [`${path}.status`]: "sending", [`${path}.leaseId`]: leaseId,
      [`${path}.nextAttemptAt`]: new Date(now.getTime() + leaseMs),
    },
    $inc: { [`${path}.attempts`]: 1 },
  }, { sort: { [`${path}.nextAttemptAt`]: 1 }, returnDocument: "after" }).lean();
  if (!incident) return false;

  const claim = { _id: incident._id, [`${path}.leaseId`]: leaseId };
  let sent;
  let reason = "NOTIFICATION_FAILED";
  try {
    sent = await send(incident, event);
  } catch (error) {
    const permanent = error.code === "EAUTH" || error.responseCode >= 500;
    reason = permanent ? "PROVIDER_REJECTED" : "NOTIFICATION_FAILED";
    const attempts = incident.notifications[event].attempts;
    if (!permanent && !incident.notifications[event].retriedAt && attempts < maxAttempts) {
      ops.log({ event: "mail_retry", category: reason, attempts });
      await Incident.updateOne(claim, {
        $set: {
          [`${path}.status`]: "queued",
          [`${path}.nextAttemptAt`]: new Date(Date.now() + Math.max(error.retryMs || 0, 60_000 * 2 ** (attempts - 1) + Math.random() * 5000)),
        },
        $unset: { [`${path}.leaseId`]: 1 },
      });
      return true;
    }
  }

  const updated = await Incident.updateOne(claim, {
    $set: {
      [`${path}.status`]: sent ? "sent" : "failed",
      ...(sent ? { [`${path}.sentAt`]: new Date() } : { [`${path}.failedAt`]: new Date(), [`${path}.reason`]: reason }),
    },
    $unset: { [`${path}.nextAttemptAt`]: 1, [`${path}.leaseId`]: 1 },
  });
  if (updated.matchedCount) {
    if (!sent) ops.log({ level: "error", event: "mail_failed", category: reason });
    else if (incident.notifications[event].attempts > 1) ops.log({ event: "mail_retry_accepted" });
  }
  return true;
}

export async function runNotifications(send) {
  if (!send) return;

  for (const event of ["opened", "resolved"]) {
    const path = `notifications.${event}`;
    const expired = await Incident.updateMany({
      [`${path}.status`]: "sending",
      $or: [{ [`${path}.attempts`]: { $gte: maxAttempts } }, { [`${path}.retriedAt`]: { $type: "date" } }],
      [`${path}.nextAttemptAt`]: { $lte: new Date() },
    }, {
      $set: { [`${path}.status`]: "failed", [`${path}.reason`]: "UNKNOWN_ACCEPTANCE", [`${path}.failedAt`]: new Date() },
      $unset: { [`${path}.nextAttemptAt`]: 1, [`${path}.leaseId`]: 1 },
    });
    if (expired.modifiedCount) ops.log({ event: "mail_acceptance_unknown", level: "error", count: expired.modifiedCount });
    for (let count = 0; count < 10; count++) {
      if (!await deliverNext(event, send)) break;
    }
  }
}
