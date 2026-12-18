import { AlertRule } from "../models/AlertRule.js";
import { HttpError } from "../middleware/errorMiddleware.js";
import { ownedResourceQuery } from "../utils/ownedResourceQuery.js";
import { resolveIncident } from "./incidentService.js";
import { getServer } from "./serverService.js";

function publicAlert(rule) {
  const { _id, serverId, name, metric, threshold, consecutiveReadings, emailEnabled, enabled } = rule;
  return { id: _id, serverId, name, metric, threshold, consecutiveReadings, emailEnabled, enabled };
}

export async function listAlerts(owner) {
  return (await AlertRule.find({ owner }).sort({ createdAt: -1 }).lean()).map(publicAlert);
}

export async function createAlert(owner, fields) {
  await getServer(owner, fields.serverId);
  return publicAlert(await AlertRule.create({ ...fields, owner, evaluationStartedAt: new Date() }));
}

export async function updateAlert(owner, id, fields) {
  const restart = ["metric", "threshold", "consecutiveReadings", "enabled"].some((key) => key in fields);
  const rule = await AlertRule.findOneAndUpdate(ownedResourceQuery(owner, id, "alert"), {
    $set: { ...fields, ...(restart && { evaluationStartedAt: new Date(), breachCount: 0 }) },
    ...(restart && { $unset: { evaluatedAt: 1, evaluatedSampleAt: 1, evaluatedMetricId: 1, evaluationLeaseId: 1, evaluationLeaseUntil: 1 } }),
  }, { returnDocument: "after" }).lean();
  if (!rule) throw new HttpError(404, "Alert rule not found.");
  if (restart) await resolveIncident("threshold", id, "Alert rule configuration changed.", { notify: false });
  return publicAlert(rule);
}

export async function removeAlert(owner, id) {
  const { deletedCount } = await AlertRule.deleteOne(ownedResourceQuery(owner, id, "alert"));
  if (!deletedCount) throw new HttpError(404, "Alert rule not found.");
  await resolveIncident("threshold", id, "Alert rule removed.", { notify: false });
}
