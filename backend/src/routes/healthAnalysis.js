import { unusualLoad } from "../services/baseline.js";
import { z } from "zod";
import { Server } from "../models/Server.js";
import { Incident } from "../models/Incident.js";
import { Metric } from "../models/Metric.js";
import { Inventory } from "./docker.js";
import { Project, Run } from "./deliveries.js";
import { model, Account } from "../models/Insights.js";
import { analyze, predict } from "../services/health.js";
import { privateApi, parse } from "./features.js";

const Acknowledgement = model("HealthAcknowledgement", { key: String }, [
  [{ owner: 1, key: 1 }, { unique: true }],
  [{ createdAt: 1 }, { expireAfterSeconds: 604800 }],
]);
const day = 86400000;
async function review(server, window, now) {
  const serverId = server._id;
  const inventory = await Inventory.findOne({ serverId, owner: server.owner }).sort({ time: -1 }).lean();
  const minutes = await Metric.aggregate([
    {
      $match: {
        serverId,
        timestamp: { $gte: new Date(+now - Math.max(day, window * 60000) - 60000), $lte: now },
      },
    },
    {
      $group: {
        _id: { $dateTrunc: { date: "$timestamp", unit: "minute" } },
        cpu: { $avg: "$cpuUsage" },
        memory: { $avg: "$memoryUsage" },
        disk: { $avg: "$diskUsage" },
      },
    },
    { $project: { time: "$_id", memory: 1, cpu: 1, disk: 1 } },
    { $sort: { time: 1 } },
  ]).option({ maxTimeMS: 6000 });
  const result = analyze(server, minutes, inventory, now, window);
  const end = new Date(now.toISOString().slice(0, 10));
  if (result.score !== null) {
    const daily = await Metric.aggregate([
      {
        $match: {
          serverId,
          timestamp: { $gte: new Date(+end - 7 * day), $lt: end },
          diskTotal: { $gt: 0 },
          diskFree: { $gte: 0 },
        },
      },
      {
        $group: {
          _id: { $dateTrunc: { date: "$timestamp", unit: "day" } },
          count: { $sum: 1 },
          capacity: { $min: "$diskTotal" },
          maximum: { $max: "$diskTotal" },
          free: { $avg: "$diskFree" },
        },
      },
      { $project: { time: "$_id", count: 1, capacity: 1, maximum: 1, free: 1 } },
      { $sort: { time: 1 } },
    ]).option({ maxTimeMS: 8000 });
    result.prediction = daily.at(-1)?.time.getTime() === +end - day ? predict(daily) : null;
    if (result.prediction && result.prediction.days <= 30)
      result.advice.push({
        key: "Capacity",
        severity: "Critical",
        evidence: "Estimated " + result.prediction.days + " days remaining",
        action: "Review growth and capacity plans.",
        href: "/servers/" + server.id,
      });
  }
  const incidents = await Incident.find({ serverId, owner: server.owner, status: "open" })
    .select("title detail")
    .limit(10);
  if (!incidents.length && result.score !== null && minutes.length >= 105) {
    const periods = await Incident.find({ owner: server.owner, serverId,
      resolvedAt: { $gte: new Date(+now - day) } }).select("openedAt resolvedAt").limit(21).lean();
    if (periods.length <= 20) result.advice.push(...unusualLoad(minutes, periods, now, server.id));
  }
  const projects = await Project.find({ owner: server.owner, servers: serverId }).distinct("_id");
  const failures = projects.length ? await Run.countDocuments({
    owner: server.owner,
    project: { $in: projects },
    status: "failed",
    start: { $gte: new Date(+now - day) },
  }) : 0;
  if (failures >= 2)
    result.advice.push({
      key: "Repeated delivery failures",
      severity: "Warning",
      evidence: failures + " failed runs in 24 hours",
      action: "Compare failing runs and recent changes.",
      href: "/deployments",
    });
  return { ...result, incidents, serverId, name: server.name, lastSeenAt: server.lastSeenAt };
}
export function analysisRoutes(secret) {
  const api = privateApi(secret);
  api.get("/", async (req, res) => {
    const owner = req.userId;
    const { page, window } = parse(
      z.object({
        page: z.coerce.number().int().min(1).max(10000).default(1),
        window: z.enum(["15", "60", "1440", "10080"]).default("15"),
      }),
      req.query,
    );
    const now = new Date();
    const servers = await Server.find({ owner })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * 5)
      .limit(6);
    const records = [];
    // At most two concurrent server reviews per page.
    const pageServers = servers.slice(0, 5);
    for (let i = 0; i < pageServers.length; i += 2) {
      records.push(...await Promise.all(pageServers.slice(i, i + 2).map(s => review(s, +window, now))));
    }
    const accounts = await Account.find({ owner, enabled: true }).select("account cache.advice").limit(10);
    const hidden = (
      await Acknowledgement.find({ owner }).sort({ createdAt: -1 }).select("key").limit(500)
    ).map((row) => row.key);
    const global = accounts.flatMap((a) =>
      (a.cache?.advice || []).slice(0, 5).map((r) => ({
        key: a.account + " " + r.resource,
        evidence: r.evidence + " · " + r.period,
        action: r.action,
        severity: r.severity,
        href: "/costs",
      })),
    );
    const problems = await Incident.find({
      owner,
      sourceType: { $in: ["budget", "pipeline"] },
      status: "open",
    }).limit(15);
    for (const p of problems)
      global.push({
        key: p.title,
        evidence: p.detail,
        severity: "Warning",
        action: "Review this open incident.",
        href: "/incidents",
      });
    res.json({ records, more: servers.length > 5, now, hidden, global });
  });
  api.post("/acknowledge", async (req, res) => {
    const { key } = parse(z.strictObject({ key: z.string().min(1).max(320) }), req.body);
    await Acknowledgement.updateOne({ owner: req.userId, key }, { $setOnInsert: { key } }, { upsert: true });
    res.sendStatus(204);
  });
  return api;
}
