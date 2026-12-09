import { HttpError } from "../middleware/errorMiddleware.js";
import { Monitor } from "../models/Monitor.js";
import { HealthCheck } from "../models/HealthCheck.js";
import { ownedResourceQuery } from "../utils/ownedResourceQuery.js";
import { parseMonitorUrl } from "./endpointProbe.js";
import { resolveIncident } from "./incidentService.js";

function publicMonitor(monitor) {
  const { _id, name, url, intervalSeconds, failureThreshold, expectedStatus, emailEnabled, enabled, status,
    consecutiveFailures, lastCheckedAt, lastStatusCode, lastLatencyMs, lastError } = monitor;
  return { id: _id, name, url, intervalSeconds, failureThreshold, expectedStatus, emailEnabled, enabled, status,
    consecutiveFailures, lastCheckedAt, lastStatusCode, lastLatencyMs, lastError };
}

function normalizeUrl(value) {
  try {
    return parseMonitorUrl(value).href;
  } catch {
    throw new HttpError(400, "Enter a public HTTP or HTTPS endpoint URL without credentials or a fragment.");
  }
}

export async function listMonitors(owner) {
  return (await Monitor.find({ owner }).sort({ createdAt: -1 }).lean()).map(publicMonitor);
}

export async function createMonitor(owner, { authorized: _confirmed, url, ...fields }) {
  const monitor = await Monitor.create({ ...fields, owner, url: normalizeUrl(url), nextCheckAt: new Date() });
  return publicMonitor(monitor);
}

export async function updateMonitor(owner, id, { authorized: _confirmed, ...fields }) {
  if (fields.url) fields.url = normalizeUrl(fields.url);
  const restart = ["url", "intervalSeconds", "failureThreshold", "expectedStatus", "enabled"].some((key) => key in fields);
  const monitor = await Monitor.findOneAndUpdate(ownedResourceQuery(owner, id, "monitor"), {
    $set: {
      ...fields,
      ...(restart && {
        status: "pending", consecutiveFailures: 0, nextCheckAt: new Date(),
        lastCheckedAt: null, lastStatusCode: null, lastLatencyMs: null, lastError: null,
      }),
    },
    ...(restart && { $unset: { leaseId: 1 } }),
  }, { returnDocument: "after" }).lean();
  if (!monitor) throw new HttpError(404, "Monitor not found.");
  if (restart) await resolveIncident("monitor", id, "Monitor configuration changed.", { notify: false });
  return publicMonitor(monitor);
}

export async function removeMonitor(owner, id) {
  const { deletedCount } = await Monitor.deleteOne(ownedResourceQuery(owner, id, "monitor"));
  if (!deletedCount) throw new HttpError(404, "Monitor not found.");
  await resolveIncident("monitor", id, "Monitor removed.", { notify: false });
  await HealthCheck.deleteMany({ monitorId: id });
}

export async function listHealthChecks(owner, id) {
  if (!await Monitor.exists(ownedResourceQuery(owner, id, "monitor"))) throw new HttpError(404, "Monitor not found.");
  return HealthCheck.find({ monitorId: id }).select("-__v -monitorId").sort({ checkedAt: -1 }).limit(30).lean();
}
