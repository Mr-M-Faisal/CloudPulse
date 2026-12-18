import { ops } from "../operations/runtime.js";
import { providerFailure } from "../operations/policy.js";
import { Project } from "./deliveries.js";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Account, Budget, audit } from "../models/Insights.js";
import { assume, fetchCosts, principal } from "../services/costs.js";
import { HttpError } from "../middleware/errorMiddleware.js";
import { privateApi, parse, owned, required } from "./features.js";
import { openIncident, resolveIncident } from "../services/incidentService.js";

const hour = 3600000;
const delay = () =>
  Math.min(168, Math.max(12, Number(process.env.AWS_COST_SYNC_INTERVAL_HOURS) || 24)) * hour;
export const roleSchema = z
  .strictObject({
    account: z.string().regex(/^\d{12}$/),
    role: z.string().regex(/^arn:aws:iam::\d{12}:role\/[\w+=,.@/-]{1,128}$/),
    region: z.string().regex(/^(us|eu|ap|ca|af|me|il|mx|sa)-[a-z]+-\d$/),
    inventory: z.boolean(),
  })
  .refine((v) => v.role.split(":")[4] === v.account);
const budgetSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(80),
    currency: z.string().regex(/^[A-Z]{3}$/),
    amount: z.number().positive().max(1e12),
    warning: z.number().positive(),
    critical: z.number().max(99),
    emailEnabled: z.boolean(),
  })
  .refine((b) => b.warning < b.critical);
export async function evaluateBudget(b, data) {
  if (!data || data.unit !== b.currency || data.current == null) return;
  const percent = (100 * data.current) / b.amount;
  const threshold = [100, b.critical, b.warning].find((t) => percent >= t) || 0;
  if (b.period !== data.month || !threshold || threshold > b.level)
    await resolveIncident("budget", b._id, "Billing period or budget status changed.", { notify: false });
  if (threshold && (b.period !== data.month || threshold > b.level)) {
    await openIncident({
      owner: b.owner,
      sourceType: "budget",
      sourceId: b._id,
      title: b.name + " · " + threshold + "% budget",
      detail: data.month + " · " + data.current.toFixed(2) + " " + data.unit + " unblended cost",
      emailEnabled: b.emailEnabled,
    });
  }
  b.level = Math.max(threshold, b.period === data.month ? b.level || 0 : 0);
  b.period = data.month;
  await b.save();
}
export async function syncCost(scope, manual = false, fetcher = fetchCosts) {
  const now = new Date();
  const account = await Account.findOneAndUpdate(
    { ...scope, enabled: true, ...(!manual && { blocked: { $ne: true } }), [manual ? "cooldown" : "next"]: { $lte: now }, lease: { $lte: now } },
    {
      $set: {
        lease: new Date(+now + 120000),
        cooldown: new Date(+now + 6 * hour),
        next: new Date(+now + delay()),
      },
    },
    { returnDocument: "after" },
  );
  if (!account) throw new HttpError(429, "Sync already running or cooling down. Retry after six hours.");
  const filter = { _id: account.id, owner: account.owner, lease: account.lease };
  try {
    const cache = await fetcher(account);
    const update = { cache, synced: new Date(), error: null, failures: 0, blocked: false, category: null };
    if (Date.now() >= +account.lease || !(await Account.updateOne(filter, { $set: update })).matchedCount)
      throw new HttpError(503, "Cost sync lease expired. Check the last successful sync.");
    if (account.failures) ops.log({ event: "cost_cache_recovered", attempts: account.failures });
    for (const budget of await Budget.find({ connection: account.id, owner: account.owner }))
      await evaluateBudget(budget, cache);
  } catch (e) {
    const error =
      e instanceof HttpError
        ? e.message
        : "Cost sync failed. Check Cost Explorer activation, permissions or throttling. Previous data retained.";
    const failure = providerFailure(account, e, delay());
    ops.log({ event: "cost_sync_failed", level: failure.blocked ? "error" : "warn", ...failure });
    await Account.updateOne(filter, { $set: { ...failure,
      error: failure.blocked ? "Automatic sync paused. Verify access and sync manually." : error },
      $max: { cooldown: failure.retryUntil } });
    throw new HttpError(503, error);
  } finally {
    await Account.updateOne(filter, { lease: new Date(0) });
  }
}
export async function costJob() {
  if (!principal()) return;
  const next = await Account.findOne({
    blocked: { $ne: true },
    enabled: true,
    next: { $lte: new Date() },
    lease: { $lte: new Date() },
  })
    .sort({ next: 1 })
    .select("_id owner");
  if (next) await syncCost({ _id: next._id, owner: next.owner });
}
export function costRoutes(secret) {
  const api = privateApi(secret);
  api.get("/", async (req, res) =>
    res.json({
      principal: principal(),
      accounts: await Account.find({ owner: req.userId }).select("-cache").limit(10),
      budgets: await Budget.find({ owner: req.userId }).limit(100),
    }),
  );
  api.get("/:id", async (req, res) => res.json(required(await Account.findOne(owned(req)))));
  api.post("/", async (req, res) => {
    if (!principal()) throw new HttpError(503, "Configure the AWS source identity first.");
    const body = parse(roleSchema, req.body);
    if ((await Account.countDocuments({ owner: req.userId })) >= 10)
      throw new HttpError(409, "Account limit reached.");
    try {
      const account = await Account.create({
        ...body,
        owner: req.userId,
        external: randomUUID(),
        enabled: false,
        lease: new Date(0),
      });
      await audit(req.userId, "aws", account.id, "prepared");
      res.status(201).json(account);
    } catch (e) {
      if (e.code === 11000) throw new HttpError(409, "This account is already registered.");
      throw e;
    }
  });
  api.post("/:id/enable", async (req, res) => {
    parse(z.strictObject({ acceptCharges: z.literal(true) }), req.body);
    const account = required(await Account.findOne({ ...owned(req), enabled: false }));
    await assume(account);
    required(
      await Account.findOneAndUpdate(
        { ...owned(req), enabled: false },
        { enabled: true, next: new Date(), cooldown: new Date(0) },
      ),
    );
    await audit(req.userId, "aws", account.id, "enabled");
    await syncCost(owned(req), true);
    res.sendStatus(204);
  });
  api.post("/:id/sync", async (req, res) => {
    await syncCost(owned(req), true);
    res.sendStatus(204);
  });
  api.post("/:id/budgets", async (req, res) => {
    const account = required(await Account.findOne({ ...owned(req), enabled: true }));
    const data = parse(budgetSchema, req.body);
    if (account.cache?.unit && data.currency !== account.cache.unit)
      throw new HttpError(400, "Use the billing currency.");
    if ((await Budget.countDocuments({ connection: account.id })) >= 10)
      throw new HttpError(409, "Budget limit reached.");
    const b = await Budget.create({ ...data, owner: req.userId, connection: account.id });
    await evaluateBudget(b, account.cache);
    res.status(201).json(b);
  });
  api.delete("/budgets/:id", async (req, res) => {
    const b = required(await Budget.findOneAndDelete(owned(req)));
    await resolveIncident("budget", b._id, "Budget removed.", { notify: false });
    res.sendStatus(204);
  });
  api.delete("/:id", async (req, res) => {
    if (await Project.exists({ owner: req.userId, account: owned(req)._id }))
      throw new HttpError(409, "Disconnect linked pipelines first.");
    const account = required(await Account.findOneAndDelete(owned(req)));
    for (const b of await Budget.find({ connection: account.id }))
      await resolveIncident("budget", b.id, "Account disconnected.", { notify: false });
    await Budget.deleteMany({ connection: account.id });
    await audit(req.userId, "aws", account.id, "disconnected");
    res.sendStatus(204);
  });
  return api;
}
