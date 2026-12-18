import { ops } from "../operations/runtime.js";
import { providerFailure } from "../operations/policy.js";
import express from "express";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { HttpError } from "../middleware/errorMiddleware.js";
import { model, Account, audit } from "../models/Insights.js";
import { Server } from "../models/Server.js";
import { Monitor } from "../models/Monitor.js";
import { openIncident, resolveIncident } from "../services/incidentService.js";
import { providers, remote, normalize, ready, seal, unseal, validSignature } from "../services/delivery.js";
import { correlate } from "../services/correlation.js";
import { privateApi, owned, required, id, parse } from "./features.js";

const oid = mongoose.Schema.Types.ObjectId;
const secret = { type: String, select: false };
export const Project = model(
  "DeliveryProject",
  {
    provider: String,
    name: String,
    remote: String,
    branch: String,
    workflow: String,
    environment: String,
    team: String,
    account: oid,
    credential: secret,
    hook: secret,
    hasHook: Boolean,
    servers: [oid],
    monitors: [oid],
    policy: Object,
    next: Date,
    lease: Date,
    synced: Date,
    error: String,
    attempted: Date,
    failures: Number,
    blocked: Boolean,
    retryUntil: Date,
    category: String,
  },
  [
    [{ owner: 1, provider: 1, remote: 1, workflow: 1, branch: 1, account: 1 }, { unique: true }],
    [{ next: 1 }],
  ],
);
export const Run = model(
  "DeliveryRun",
  {
    project: oid,
    external: String,
    kind: String,
    status: String,
    raw: String,
    start: Date,
    end: Date,
    duration: Number,
    branch: String,
    sha: String,
    message: String,
    url: String,
    environment: String,
    trigger: String,
    updated: Date,
  },
  [
    [{ project: 1, external: 1 }, { unique: true }],
    [{ owner: 1, start: -1 }],
    [{ project: 1, end: -1 }],
    [{ start: 1 }, { expireAfterSeconds: 90 * 86400 }],
  ],
);
const Receipt = model("HookReceipt", { project: oid, delivery: String, digest: String }, [
  [{ project: 1, delivery: 1 }, { unique: true }],
  [{ project: 1, digest: 1 }, { unique: true }],
  [{ createdAt: 1 }, { expireAfterSeconds: 7 * 86400 }],
]);
const short = z.string().trim().max(128);
const login = z.strictObject({
  provider: z.enum(providers),
  team: short.optional(),
  account: id.optional(),
  token: z
    .string()
    .regex(/^[!-~]{10,2048}$/)
    .optional(),
});
const fields = {
  servers: z.array(id).max(5),
  monitors: z.array(id).max(5),
  environment: short,
  policy: z.strictObject({
    failures: z.int().min(1).max(10),
    minutes: z.int().min(0).max(1440),
    rate: z.number().min(0).max(100),
    degradation: z.number().min(0).max(1000),
    emailEnabled: z.boolean(),
  }),
};
const connect = login.extend({
  ...fields,
  remote: short.min(1),
  workflow: z.string().max(24).regex(/^\d*$/),
  branch: short,
  hook: z.string().min(32).max(256).optional(),
});
const context = (p) => p.owner + ":" + p._id + ":" + p.provider;
const offline = () =>
  new HttpError(503, "Provider unavailable. Check integration credentials and selected project.");
async function credentials(owner, input) {
  if (input.provider.startsWith("code")) {
    if (!input.account) throw new HttpError(400, "Choose a connected AWS account.");
    return {
      provider: input.provider,
      account: required(await Account.findOne({ _id: input.account, owner, enabled: true }).select("-cache")),
    };
  }
  if (!ready() || !input.token)
    throw new HttpError(503, "Configure the integration key and supply a scoped token.");
  return { provider: input.provider, token: input.token, team: input.team };
}
async function discover(owner, input) {
  const auth = await credentials(owner, input);
  try {
    return await remote(auth);
  } catch (e) {
    throw e instanceof HttpError ? e : offline();
  }
}
async function links(owner, body) {
  if (
    (await Server.countDocuments({ owner, _id: { $in: body.servers } })) !== body.servers.length ||
    (await Monitor.countDocuments({ owner, _id: { $in: body.monitors } })) !== body.monitors.length
  )
    throw new HttpError(404, "Linked resource not found.");
}

async function alerts(p) {
  const list = await Run.find({ project: p.id, owner: p.owner, status: { $in: ["successful", "failed"] } })
    .sort({ end: -1, start: -1 })
    .limit(10);
  if (!list.length) return;
  const last = list[0],
    rules = p.policy;
  const rate = (list.filter((r) => r.status === "successful").length * 100) / list.length;
  let reason;
  if (list.length >= rules.failures && list.slice(0, rules.failures).every((r) => r.status === "failed"))
    reason = "Consecutive failures: " + rules.failures;
  else if (rules.minutes && last.duration > rules.minutes * 60)
    reason = "Duration exceeded " + rules.minutes + " minutes";
  else if (list.length >= 5 && rate < rules.rate)
    reason = "Success rate " + rate.toFixed(1) + "% across " + list.length + " runs";
  else if (rules.degradation && last.status === "successful" && last.kind === "deployment") {
    const comparison = await correlate(p, last, 15);
    const increase = !comparison.overlap && comparison.rows.find((r) => r.change >= rules.degradation);
    if (increase)
      reason =
        increase.field + " rose " + increase.change.toFixed(1) + "% near deployment. Correlation only.";
  }
  if (reason)
    await openIncident({
      sourceType: "pipeline",
      owner: p.owner,
      sourceId: p._id,
      emailEnabled: rules.emailEnabled,
      title: p.name + " · " + last.kind,
      detail: reason,
    });
  else if (last.status === "successful")
    await resolveIncident("pipeline", p.id, "Latest successful run is within policy.");
}
export async function reconcile(scope) {
  const now = Date.now();
  const project = await Project.findOneAndUpdate(
    { ...scope, lease: { $lte: new Date() },
      $and: [{ $or: [{ retryUntil: null }, { retryUntil: { $lte: new Date() } }] }] },
    { attempted: new Date(now), lease: new Date(now + 90000), next: new Date(now + 15 * 60000) },
    { returnDocument: "after" },
  ).select("+credential");
  if (!project) throw new HttpError(429, "Sync running or recently completed.");
  const match = { _id: project.id, owner: project.owner, lease: project.lease };
  try {
    const auth = await credentials(project.owner, {
      provider: project.provider,
      account: project.account,
      team: project.team,
      token: project.credential && unseal(project.credential, context(project)),
    });
    const records = await remote(auth, project);
    if (Date.now() >= +project.lease || !(await Project.exists(match))) throw offline();
    for (const record of records.slice(0, 30)) {
      const row = normalize(project, record);
      if (!row || row.start < new Date(now - 90 * 86400000)) continue;
      const filter = { owner: project.owner, project: project.id, external: row.external };
      const prior = await Run.findOne(filter);
      if (prior && (prior.updated > row.updated || (prior.end && !row.end))) continue;
      if (Date.now() >= +project.lease) throw offline();
      if (prior) {
        await Run.updateOne({ ...filter, updated: prior.updated, end: prior.end ?? null }, { $set: row });
      } else {
        await Run.updateOne(filter, { $setOnInsert: row }, { upsert: true });
      }
    }
    if (Date.now() >= +project.lease || !(await Project.exists(match))) throw offline();
    await alerts(project);
    const saved = await Project.updateOne(match, { synced: new Date(), error: null, failures: 0, blocked: false, category: null });
    if (!saved.matchedCount) throw offline();
    if (project.failures) ops.log({ event: "deployment_sync_recovered", attempts: project.failures });
  } catch (error) {
    const failure = providerFailure(project, error, 15 * 60000);
    ops.log({ event: "deployment_sync_failed", level: failure.blocked ? "error" : "warn", ...failure });
    await Project.updateOne(match, {
      ...failure,
      error: failure.blocked ? "Automatic sync paused. Verify access and sync manually." : offline().message,
    });
    throw offline();
  } finally {
    await Project.updateOne(match, { lease: new Date(0) });
  }
}
export async function deploymentJob() {
  const p = await Project.findOne({ blocked: { $ne: true }, next: { $lte: new Date() }, lease: { $lte: new Date() } })
    .select("_id owner")
    .sort({ next: 1 });
  if (p) await reconcile({ _id: p.id, owner: p.owner, blocked: { $ne: true }, next: { $lte: new Date() } });
}
export function githubHook() {
  const router = express.Router();
  router.post(
    "/:id",
    rateLimit({ windowMs: 60000, limit: 60 }),
    express.raw({ type: "application/json", limit: "256kb", inflate: false }),
    async (req, res) => {
      const p = required(
        await Project.findOne({ _id: parse(id, req.params.id), provider: "github", hasHook: true }).select(
          "+hook",
        ),
      );
      const delivery = req.get("x-github-delivery");
      const signature = req.get("x-hub-signature-256");
      if (
        !Buffer.isBuffer(req.body) ||
        !validSignature(req.body, unseal(p.hook, context(p) + ":hook"), signature)
      )
        throw new HttpError(401, "Invalid webhook signature.");
      if (req.get("x-github-event") === "ping") return res.sendStatus(204);
      if (req.get("x-github-event") !== "workflow_run" || !z.uuid().safeParse(delivery).success)
        throw new HttpError(400, "Invalid event.");
      let data;
      try {
        data = JSON.parse(req.body);
      } catch {
        throw new HttpError(400, "Invalid event.");
      }
      if (String(data?.repository?.id) !== p.remote || !data.workflow_run?.id)
        throw new HttpError(403, "Wrong repository.");
      try {
        await Receipt.create({ owner: p.owner, project: p.id, delivery, digest: signature });
        // Treat deliveries as hints only. Poll canonical records using the owner's access.
        await Project.updateOne({ _id: p.id, error: null }, { $min: { next: new Date() } });
      } catch (e) {
        if (e.code !== 11000) throw e;
      }
      res.sendStatus(202);
    },
  );
  return router;
}

export function deliveryRoutes(secret) {
  const api = privateApi(secret);
  api.get("/", async (req, res) => {
    const owner = req.userId;
    const projects = await Project.find({ owner }).limit(30);
    const query = parse(z.object({ before: z.iso.datetime().optional(), project: id.optional() }), req.query);
    const ids = projects.filter(p => !query.project || p.id === query.project).map(p => p.id);
    const runs = ids.length ? await Run.find({
      owner,
      project: { $in: ids },
      ...(query.before && { start: { $lt: new Date(query.before) } }),
    })
      .sort({ start: -1, _id: -1 })
      .limit(200) : [];
    res.json({ projects, runs, ready: ready(), webhookBase: req.app.locals.installation.publicApiUrl });
  });
  api.post("/discover", async (req, res) => {
    const input = parse(login.extend({ remote: short.optional() }), req.body);
    const data = await discover(req.userId, input);
    if (!input.remote) return res.json(data.slice(0, 100));
    const project = required(data.find((x) => x.id === input.remote && input.provider === "github"));
    res.json(
      await remote(await credentials(req.userId, input), { remote: project.id, name: project.name }, true),
    );
  });
  api.post("/", async (req, res) => {
    const owner = req.userId;
    const body = parse(connect, req.body);
    if (
      (body.provider !== "github" && (body.branch || body.workflow || body.hook)) ||
      (body.provider.startsWith("code") ? body.token : body.account)
    )
      throw new HttpError(400, "Unexpected provider settings.");
    await links(owner, body);
    if ((await Project.countDocuments({ owner })) >= 30) throw new HttpError(409, "Project limit reached.");
    const verified = required((await discover(owner, body)).find((r) => r.id === body.remote));
    const { token, hook, ...settings } = body;
    const project = new Project({
      ...settings,
      owner,
      name: verified.name,
      hasHook: !!hook && body.provider === "github",
      lease: new Date(0),
      next: new Date(),
    });
    if (token) project.credential = seal(token, context(project));
    if (project.hasHook) project.hook = seal(hook, context(project) + ":hook");
    try {
      await project.save();
    } catch (e) {
      if (e.code === 11000) throw new HttpError(409, "Already connected.");
      throw e;
    }
    await audit(owner, body.provider, project.id, "connected");
    // A saved connection remains manageable if the provider is temporarily unavailable.
    try {
      await reconcile({ _id: project.id, owner });
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
    }
    res.sendStatus(204);
  });
  api.put("/:id", async (req, res) => {
    const body = parse(z.strictObject(fields), req.body);
    await links(req.userId, body);
    required(await Project.findOneAndUpdate(owned(req), body));
    await audit(req.userId, "delivery", req.params.id, "policy updated");
    res.sendStatus(204);
  });
  api.put("/:id/credentials", async (req, res) => {
    const p = required(await Project.findOne(owned(req)).select("+hook"));
    if (p.provider.startsWith("code")) throw new HttpError(400, "Update the AWS source identity instead.");
    const { token, hook } = parse(
      z.strictObject({
        token: z.string().regex(/^[!-~]{10,2048}$/),
        hook: z.string().min(32).max(256).optional(),
      }),
      req.body,
    );
    const verified = required(
      (await discover(req.userId, { provider: p.provider, token, team: p.team })).find(
        (r) => r.id === p.remote,
      ),
    );
    const changes = { credential: seal(token, context(p)), name: verified.name, blocked: false, failures: 0, next: new Date(Math.max(Date.now(), +p.retryUntil || 0)) };
    if (p.provider === "github" && (hook || p.hook)) {
      changes.hook = seal(hook || unseal(p.hook, context(p) + ":hook"), context(p) + ":hook");
      changes.hasHook = true;
    }
    required(await Project.findOneAndUpdate({ ...owned(req), lease: { $lte: new Date() } }, changes));
    await audit(req.userId, p.provider, p.id, "credentials rotated");
    res.sendStatus(204);
  });
  api.post("/:id/sync", async (req, res) => {
    required(await Project.exists(owned(req)));
    await reconcile({
      ...owned(req),
      $or: [{ attempted: null }, { attempted: { $lt: new Date(Date.now() - 60000) } }],
    });
    res.sendStatus(204);
  });
  api.delete("/:id", async (req, res) => {
    const p = required(await Project.findOneAndDelete(owned(req)));
    await Run.deleteMany({ owner: req.userId, project: p.id });
    await resolveIncident("pipeline", p.id, "Project disconnected.", { notify: false });
    await audit(req.userId, p.provider, p.id, "disconnected");
    res.sendStatus(204);
  });
  api.get("/runs/:id", async (req, res) => {
    const run = required(await Run.findOne(owned(req)));
    const p = required(await Project.findOne({ _id: run.project, owner: req.userId }));
    const minutes = parse(z.coerce.number().int().min(5).max(60).default(15), req.query.minutes);
    res.json({ run, project: p, ...(await correlate(p, run, minutes)) });
  });
  return api;
}
