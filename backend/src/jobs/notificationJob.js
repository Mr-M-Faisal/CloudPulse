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
    [`${path}.attempts`]: { $lt: maxAttempts },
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
  try {
    sent = await send(incident, event);
  } catch {
    const attempts = incident.notifications[event].attempts;
    if (attempts < maxAttempts) {
      await Incident.updateOne(claim, {
        $set: {
          [`${path}.status`]: "queued",
          [`${path}.nextAttemptAt`]: new Date(Date.now() + 60_000 * 2 ** (attempts - 1)),
        },
        $unset: { [`${path}.leaseId`]: 1 },
      });
      return true;
    }
  }

  await Incident.updateOne(claim, {
    $set: {
      [`${path}.status`]: sent ? "sent" : "failed",
      ...(sent && { [`${path}.sentAt`]: new Date() }),
    },
    $unset: { [`${path}.nextAttemptAt`]: 1, [`${path}.leaseId`]: 1 },
  });
  return true;
}

export async function runNotifications(send) {
  if (!send) return;

  for (const event of ["opened", "resolved"]) {
    const path = `notifications.${event}`;
    await Incident.updateMany({
      [`${path}.status`]: "sending", [`${path}.attempts`]: { $gte: maxAttempts },
      [`${path}.nextAttemptAt`]: { $lte: new Date() },
    }, {
      $set: { [`${path}.status`]: "failed" },
      $unset: { [`${path}.nextAttemptAt`]: 1, [`${path}.leaseId`]: 1 },
    });
    for (let count = 0; count < 10; count++) {
      if (!await deliverNext(event, send)) break;
    }
  }
}
