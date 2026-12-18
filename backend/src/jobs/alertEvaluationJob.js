import { randomUUID } from "node:crypto";
import { AlertRule, metricLabels } from "../models/AlertRule.js";
import { Metric } from "../models/Metric.js";
import { Server } from "../models/Server.js";
import { openIncident, resolveIncident } from "../services/incidentService.js";

const evaluationLeaseMs = 60_000;

async function applyReading(rule, sample, breaches) {
  const label = metricLabels[rule.metric];
  const value = sample[rule.metric];
  if (breaches === 0) {
    await resolveIncident("threshold", rule._id, `${label} returned below ${rule.threshold}%.`);
  } else if (breaches === rule.consecutiveReadings) {
    await openIncident({
      owner: rule.owner, serverId: rule.serverId, sourceType: "threshold", sourceId: rule._id,
      title: rule.name, emailEnabled: rule.emailEnabled,
      detail: `${label} reached ${value}% after ${rule.consecutiveReadings} consecutive readings at or above ${rule.threshold}%.`,
    });
  }
}

async function evaluateRule(id, cutoff, longestGap) {
  const leaseId = randomUUID();
  const now = new Date();
  const rule = await AlertRule.findOneAndUpdate({
    _id: id, enabled: true,
    $or: [{ evaluationLeaseUntil: { $exists: false } }, { evaluationLeaseUntil: { $lte: now } }],
  }, { $set: { evaluationLeaseId: leaseId, evaluationLeaseUntil: new Date(now.getTime() + evaluationLeaseMs) } },
  { returnDocument: "after" }).lean();
  if (!rule) return;

  const claim = { _id: id, evaluationLeaseId: leaseId, enabled: true };
  try {
    if (!await Server.exists({ _id: rule.serverId, owner: rule.owner, status: "online", lastSeenAt: { $gt: cutoff } })) return;

    const filter = { serverId: rule.serverId, receivedAt: { $gte: rule.evaluationStartedAt, $gt: cutoff } };
    let watermark = Math.max(+cutoff, +rule.evaluatedSampleAt || 0);
    filter.timestamp = { $gt: new Date(watermark) };
    if (rule.evaluatedAt) {
      filter.$or = [
        { receivedAt: { $gt: rule.evaluatedAt } },
        { receivedAt: rule.evaluatedAt, _id: { $gt: rule.evaluatedMetricId } },
      ];
    }

    const samples = await Metric.find(filter).select(`timestamp receivedAt ${rule.metric}`)
      .sort({ receivedAt: 1, _id: 1 }).limit(30).lean();
    let breaches = rule.breachCount;
    let previousTime = rule.evaluatedAt;
    for (const sample of samples) {
      if (+sample.timestamp <= watermark) continue;
      watermark = +sample.timestamp;
      if (previousTime && sample.receivedAt - previousTime >= longestGap) breaches = 0;
      breaches = sample[rule.metric] >= rule.threshold ? Math.min(breaches + 1, rule.consecutiveReadings) : 0;

      // Replay the transition safely if the process stops before saving the cursor.
      if (Date.now() >= +rule.evaluationLeaseUntil || !await AlertRule.exists(claim)) break;
      await applyReading(rule, sample, breaches);
      const updated = await AlertRule.updateOne({ ...claim, evaluationLeaseUntil: { $gt: new Date() } }, {
        $set: { breachCount: breaches, evaluatedAt: sample.receivedAt, evaluatedSampleAt: sample.timestamp, evaluatedMetricId: sample._id },
      });
      if (!updated.matchedCount) break;
      previousTime = sample.receivedAt;
    }
  } finally {
    await AlertRule.updateOne(claim, { $unset: { evaluationLeaseId: 1, evaluationLeaseUntil: 1 } });
  }
}

export async function runAlertEvaluation(offlineAfterSeconds, now = new Date()) {
  const longestGap = offlineAfterSeconds * 1000;
  const cutoff = new Date(now.getTime() - longestGap);
  for await (const rule of AlertRule.find({ enabled: true }).select("_id").lean().cursor()) {
    await evaluateRule(rule._id, cutoff, longestGap);
  }
}
