import mongoose from "mongoose";
import { Metric } from "../models/Metric.js";
import { HealthCheck } from "../models/HealthCheck.js";
import { Server } from "../models/Server.js";
import { Monitor } from "../models/Monitor.js";

export function compare(rows, at, field) {
  const values = (side) =>
    rows.filter((r) => +r.time >= +at === side && Number.isFinite(r[field])).map((r) => r[field]);
  const mean = (arr) => (arr.length >= 3 ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  const left = values(false),
    right = values(true);
  const before = mean(left),
    after = mean(right);
  return {
    field,
    before,
    after,
    counts: [left.length, right.length],
    change: before > 0 && after != null ? ((after - before) * 100) / before : null,
  };
}
export async function correlate(project, run, minutes) {
  if (!run.end || run.status !== "successful") return { rows: [], overlap: false };
  const owner = project.owner,
    span = minutes * 60000;
  const window = { $gte: new Date(+run.end - span), $lt: new Date(+run.end + span) };
  const peers = await mongoose.models.DeliveryProject.find({
    owner,
    $or: [{ servers: { $in: project.servers } }, { monitors: { $in: project.monitors } }],
  }).distinct("_id");
  const overlap = !!(await mongoose.models.DeliveryRun.exists({
    owner,
    project: { $in: peers },
    _id: { $ne: run._id },
    status: "successful",
    end: window,
  }));
  const rows = [];
  for (const server of await Server.find({ owner, _id: { $in: project.servers } })) {
    const data = await Metric.find({ serverId: server._id, timestamp: window })
      .select("timestamp cpuUsage memoryUsage")
      .limit(3000)
      .lean();
    for (const field of ["cpuUsage", "memoryUsage"])
      rows.push({
        resource: server.name,
        ...compare(
          data.map((d) => ({ ...d, time: d.timestamp })),
          run.end,
          field,
        ),
      });
  }
  for (const monitor of await Monitor.find({ owner, _id: { $in: project.monitors } })) {
    const data = await HealthCheck.find({ monitorId: monitor._id, checkedAt: window, ok: true })
      .limit(3000)
      .lean();
    rows.push({
      resource: monitor.name,
      ...compare(
        data.map((d) => ({ ...d, time: d.checkedAt })),
        run.end,
        "latencyMs",
      ),
    });
  }
  return { overlap, rows };
}
