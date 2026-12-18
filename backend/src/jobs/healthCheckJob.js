import { randomUUID } from "node:crypto";
import { HealthCheck } from "../models/HealthCheck.js";
import { Monitor } from "../models/Monitor.js";
import { probeEndpoint } from "../services/endpointProbe.js";
import { openIncident, resolveIncident } from "../services/incidentService.js";

const leaseMs = 30_000;

async function checkOne(probe) {
  const now = new Date();
  const leaseId = randomUUID();
  const monitor = await Monitor.findOneAndUpdate({ enabled: true, nextCheckAt: { $lte: now } }, {
    $set: { leaseId, nextCheckAt: new Date(now.getTime() + leaseMs) },
  }, { sort: { nextCheckAt: 1 }, returnDocument: "after" }).lean();
  if (!monitor) return false;

  const result = await probe(monitor);
  const checkedAt = new Date();
  const current = await Monitor.findOneAndUpdate({ _id: monitor._id, enabled: true, leaseId, nextCheckAt: { $gt: checkedAt } }, {
    $set: {
      status: result.ok ? "up" : "down",
      lastCheckedAt: checkedAt,
      lastStatusCode: result.statusCode,
      lastLatencyMs: result.latencyMs,
      lastError: result.error,
      nextCheckAt: new Date(checkedAt.getTime() + monitor.intervalSeconds * 1000),
      ...(result.ok && { consecutiveFailures: 0 }),
    },
    ...(!result.ok && { $inc: { consecutiveFailures: 1 } }),
    $unset: { leaseId: 1 },
  }, { returnDocument: "after" }).lean();
  if (!current) return true;

  await HealthCheck.create({ monitorId: monitor._id, checkedAt, ...result });
  if (result.ok) {
    await resolveIncident("monitor", monitor._id, "Endpoint returned the expected HTTP response.");
  } else if (current.consecutiveFailures >= current.failureThreshold) {
    await openIncident({
      owner: current.owner, sourceType: "monitor", sourceId: current._id, emailEnabled: current.emailEnabled,
      title: `${current.name} is unavailable`,
      detail: `${current.consecutiveFailures} consecutive checks failed${result.statusCode ? `, last HTTP status ${result.statusCode}` : ""}.`,
    }, checkedAt);
  }

  return true;
}

export async function runHealthChecks(probe = probeEndpoint) {
  // Claim work in small batches so each endpoint check has a bounded time and capacity cost.
  const workers = await Promise.allSettled(Array.from({ length: 4 }, async () => {
    for (let index = 0; index < 5; index++) {
      if (!await checkOne(probe)) break;
    }
  }));
  const failed = workers.find(({ status }) => status === "rejected");
  if (failed) throw failed.reason;
}
