import { Incident } from "../models/Incident.js";
import { Server } from "../models/Server.js";
import { openIncident, resolveIncident } from "../services/incidentService.js";

function updateStatus(server, status) {
  return Server.findOneAndUpdate({
    _id: server._id, lastSeenAt: server.lastSeenAt, status: server.status,
  }, { $set: { status } }, { returnDocument: "after" }).lean();
}

export async function runOfflineDetection({ afterSeconds, emailEnabled, onStatus = () => {} }, now = new Date()) {
  const cutoff = new Date(now.getTime() - afterSeconds * 1000);
  const stale = Server.find({
    status: { $in: ["online", "offline"] },
    lastSeenAt: { $type: "date", $lte: cutoff },
  }).lean().cursor();

  for await (const server of stale) {
    const current = server.status === "offline" ? server : await updateStatus(server, "offline");
    if (!current) continue;
    if (server.status !== current.status) onStatus(current);
    await openIncident({
      owner: current.owner, serverId: current._id, sourceType: "offline", sourceId: current._id,
      title: `${current.name} is offline`, emailEnabled,
      detail: `No agent reading was received within ${afterSeconds} seconds.`,
    }, now);
  }

  const fresh = Server.find({ status: { $in: ["offline", "pending"] }, lastSeenAt: { $gt: cutoff } }).lean().cursor();
  for await (const server of fresh) {
    const current = await updateStatus(server, "online");
    if (current) onStatus(current);
  }

  for await (const incident of Incident.find({ sourceType: "offline", status: "open" }).lean().cursor()) {
    if (await Server.exists({ _id: incident.sourceId, status: "online", lastSeenAt: { $gt: cutoff } })) {
      await resolveIncident("offline", incident.sourceId, "The monitoring agent sent a new reading.", { now });
    }
  }
}
