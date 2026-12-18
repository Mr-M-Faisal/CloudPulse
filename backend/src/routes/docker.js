import express from "express";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { requireAgent } from "../middleware/agentAuthMiddleware.js";
import { HttpError } from "../middleware/errorMiddleware.js";
import { Server } from "../models/Server.js";
import { getServer } from "../services/serverService.js";
import { openIncident, resolveIncident } from "../services/incidentService.js";
import { privateApi, parse, periods, id, range, required } from "./features.js";

const oid = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema({
  owner: oid,
  serverId: oid,
  time: Date,
  state: String,
  items: [Object],
  expires: Date,
});
schema.index({ serverId: 1, time: -1 }, { unique: true });
schema.index({ expires: 1 }, { expireAfterSeconds: 0 });
export const Inventory = mongoose.model("Inventory", schema);
const watch = new mongoose.Schema({
  owner: oid,
  serverId: oid,
  name: String,
  cpu: Number,
  memory: Number,
  restarts: Number,
  cooldown: Number,
  emailEnabled: Boolean,
  mutedUntil: Date,
});
watch.index({ serverId: 1, name: 1 }, { unique: true });
export const Watch = mongoose.model("ContainerWatch", watch);

const name = z.string().regex(/^[a-zA-Z0-9_.-]{1,128}$/);
const number = z.int().nonnegative().optional();
// Cumulative CPU nanoseconds can exceed 2^53. Preserve double precision for interval deltas.
const nanoseconds = z
  .number()
  .nonnegative()
  .max(2 ** 64)
  .refine(Number.isInteger)
  .optional();
const cid = z.string().regex(/^[a-f0-9]{64}$/);
const item = z.strictObject({
  id: cid,
  name,
  image: z.string().max(256),
  state: z.enum(["running", "stopped", "paused", "dead", "restarting", "exited", "created", "removing"]),
  health: z.enum(["none", "starting", "healthy", "unhealthy"]).optional(),
  created: number,
  started: number,
  restarts: number,
  memory: number,
  limit: number,
  rx: number,
  tx: number,
  read: number,
  write: number,
  processes: number,
  cpuTotal: nanoseconds,
  systemTotal: nanoseconds,
  cores: z.int().min(1).max(4096).optional(),
});
const body = z.strictObject({
  serverId: id,
  state: z.enum(["ok", "partial", "missing", "disabled", "denied", "unavailable"]),
  collected: number,
  items: z.array(item).max(100),
});
const settings = z.strictObject({
  name,
  cpu: z.number().positive().max(409600),
  memory: z.number().positive().max(100),
  restarts: z.int().positive().max(10000),
  cooldown: z.int().min(1).max(1440),
  emailEnabled: z.boolean(),
});

export function compute(row, prev, seconds) {
  const data = { ...row };
  if (row.limit && row.memory != null) data.percent = (row.memory / row.limit) * 100;
  if (!prev || prev.id !== row.id || prev.started !== row.started || seconds <= 0 || seconds > 240)
    return data;
  const cpu = row.cpuTotal - prev.cpuTotal;
  const system = row.systemTotal - prev.systemTotal;
  if (cpu >= 0 && system > 0 && row.cores) data.cpu = (cpu / system) * row.cores * 100;
  for (const key of ["rx", "tx", "read", "write"]) {
    const diff = row[key] - prev[key];
    if (diff >= 0) data[key + "Rate"] = diff / seconds;
  }
  return data;
}

async function evaluate({ owner, serverId, items }) {
  for (const rule of await Watch.find({ owner, serverId }).limit(100)) {
    const row = items.find((c) => c.name === rule.name);
    const reason = !row
      ? "Missing from inventory"
      : row.state !== "running"
        ? row.state
        : row.health === "unhealthy"
          ? "Unhealthy"
          : row.cpu >= rule.cpu
            ? "CPU above threshold"
            : row.percent >= rule.memory
              ? "Memory above threshold"
              : row.restarts >= rule.restarts
                ? "Restart threshold reached"
                : null;
    if (!reason) {
      await resolveIncident("docker", rule._id, "Container running without observed breaches.");
    } else if (!rule.mutedUntil || rule.mutedUntil <= new Date()) {
      await openIncident({
        sourceType: "docker",
        owner,
        serverId,
        sourceId: rule._id,
        emailEnabled: rule.emailEnabled,
        title: "Container " + rule.name,
        detail: reason,
      });
      await Watch.updateOne({ _id: rule._id }, { mutedUntil: new Date(Date.now() + rule.cooldown * 60000) });
    }
  }
}

export function dockerRoutes(secret, days) {
  const router = express.Router();
  router.post(
    "/samples",
    express.json({ limit: "128kb" }),
    (req, res, next) => {
      req.validatedBody = parse(body, req.body);
      next();
    },
    requireAgent,
    rateLimit({
      windowMs: 60000,
      limit: 4,
      keyGenerator: (req) => req.agent._id.toLowerCase(),
      message: { message: "Wait before sending another inventory." },
    }),
    async (req, res) => {
      const { serverId, items, state, collected } = req.validatedBody;
      const server = await Server.findOne(req.agent).select("owner");
      if (!server || req.agent.pendingTokenHash) throw new HttpError(401, "Send a host reading first.");
      const time = collected ? new Date(collected * 1000) : new Date(Math.floor(Date.now() / 60000) * 60000);
      if (
        !Number.isFinite(+time) ||
        Math.abs(Date.now() - time) > 240000 ||
        new Set(items.map((i) => i.id)).size !== items.length ||
        (!["ok", "partial"].includes(state) && items.length)
      )
        throw new HttpError(400, "Invalid inventory.");
      const previous = await Inventory.findOne({ serverId }).sort({ time: -1 }).lean();
      if (previous && time <= previous.time) return res.sendStatus(200);
      const byId = new Map(previous?.items.map(item => [item.id, item]));
      const rows = items.map((row) =>
        compute(
          row,
          byId.get(row.id),
          (time - previous?.time) / 1000,
        ),
      );
      try {
        const record = await Inventory.create({
          owner: server.owner,
          serverId,
          time,
          state,
          items: rows,
          expires: new Date(+time + days * 86400000),
        });
        if (state === "ok") await evaluate(record);
        res.sendStatus(201);
      } catch (e) {
        if (e.code === 11000) return res.sendStatus(200);
        throw e;
      }
    },
  );
  router.use(express.json({ limit: "16kb" }));
  const api = privateApi(secret);
  api.use("/:server", async (req, res, next) => {
    await getServer(req.userId, req.params.server);
    req.scope = { owner: req.userId, serverId: req.params.server };
    next();
  });
  api.get("/:server", async (req, res) => {
    const [latest, rules] = await Promise.all([
      Inventory.findOne(req.scope).sort({ time: -1 }).lean(),
      Watch.find(req.scope).limit(100).lean(),
    ]);
    res.json({ latest, rules });
  });
  api.get("/:server/history/:container", async (req, res) => {
    const key = parse(cid, req.params.container);
    const hours = periods[parse(range, req.query.range)];
    const bucket = Math.ceil((hours * 60) / 360) * 60000;
    const rows = await Inventory.find(
      { ...req.scope, time: { $gte: new Date(Date.now() - hours * 3600000) }, "items.id": key },
      { "items.$": 1, time: 1 },
    )
      .sort({ time: 1 })
      .maxTimeMS(10000)
      .lean()
      .cursor();
    const points = new Map();
    for await (const row of rows)
      points.set(Math.floor(+row.time / bucket), { ...row.items[0], time: +row.time });
    res.json([...points.values()]);
  });
  api.put("/:server/rules", async (req, res) => {
    const rule = parse(settings, req.body);
    const current = await Inventory.findOne(req.scope).sort({ time: -1 }).lean();
    required(current?.items.find((row) => row.name === rule.name));
    if (
      (await Watch.countDocuments(req.scope)) >= 100 &&
      !(await Watch.exists({ ...req.scope, name: rule.name }))
    )
      throw new HttpError(409, "Remove an old rule before adding another.");
    await Watch.updateOne({ ...req.scope, name: rule.name }, { $set: rule }, { upsert: true });
    res.sendStatus(204);
  });
  api.delete("/:server/rules/:id", async (req, res) => {
    const rule = required(await Watch.findOneAndDelete({ ...req.scope, _id: parse(id, req.params.id) }));
    await resolveIncident("docker", rule.id, "Monitoring disabled.", { notify: false });
    res.sendStatus(204);
  });
  return router.use(api);
}
