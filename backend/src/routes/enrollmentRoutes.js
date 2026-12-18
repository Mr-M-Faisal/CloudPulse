import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { HttpError } from "../middleware/errorMiddleware.js";
import { validateBody } from "../middleware/validationMiddleware.js";
import { Enrollment } from "../models/Enrollment.js";
import { Server } from "../models/Server.js";
import { getServer, ownerQuery } from "../services/serverService.js";
import { checkPublished, installation, release, previousRelease } from "../services/agentRelease.js";
import { generateAgentToken, hashAgentToken } from "../utils/generateAgentToken.js";

const options = {
  standardHeaders: "draft-8", legacyHeaders: false, windowMs: 60_000,
  message: { message: "Too many setup requests. Please wait one minute." },
};
const issue = z.strictObject({ replace: z.boolean().default(false) }).default({ replace: false });
const identity = z.strictObject({ serverId: z.string().regex(/^[a-f0-9]{24}$/) });
const resetSetup = { pendingTokenHash: 1, setupId: 1, setupExpiresAt: 1 };

export function setupRoutes() {
  const router = Router();
  const limit = rateLimit({ ...options, limit: 12, keyGenerator: req => req.userId });
  router.post("/:id/enrollment", limit, validateBody(issue), async (req, res) => {
    const where = ownerQuery(req.userId, req.params.id);
    const { publicApiUrl, enrollmentTtl } = req.app.locals.installation;
    const { replace } = req.validatedBody;
    const server = await getServer(req.userId, where._id);
    if (req.app.locals.installation.verifyRelease) await checkPublished(publicApiUrl);
    const { hash, token } = generateAgentToken();
    const result = installation(publicApiUrl, server.id, token, replace);
    const expiresAt = new Date(Date.now() + enrollmentTtl * 1000);
    const record = await Enrollment.create({ owner: req.userId, server: server.id, hash, expiresAt });
    // Only the latest generation may be exchanged, even during concurrent revocation.
    const updated = await Server.updateOne({
      ...where, ...(!replace && { agentTokenHash: null }),
    }, {
      $set: { setupId: record._id, setupExpiresAt: expiresAt, setupState: "waiting" },
      $unset: { pendingTokenHash: 1 },
    });
    if (!updated.matchedCount) {
      await record.deleteOne();
      throw new HttpError(409, "Confirm replacement of the existing agent first.");
    }
    res.status(201).json({ ...result, expiresAt });
  });
  router.get("/:id/installation-status", async (req, res) => {
    res.json({ server: await getServer(req.userId, req.params.id) });
  });
  router.delete("/:id/enrollment", async (req, res) => {
    const update = await Server.updateOne(ownerQuery(req.userId, req.params.id),
      { $unset: { ...resetSetup, setupState: 1 } });
    if (!update.matchedCount) throw new HttpError(404, "Server not found.");
    res.sendStatus(204);
  });
  router.delete("/:id/agent", async (req, res) => {
    const update = await Server.updateOne(ownerQuery(req.userId, req.params.id), {
      $unset: { ...resetSetup, agentTokenHash: 1, setupState: 1 },
      $set: { status: "revoked" },
    });
    if (!update.matchedCount) throw new HttpError(404, "Server not found.");
    res.sendStatus(204);
  });
  return router;
}

function bearer(req) {
  const token = /^Bearer ([\w-]{43})$/.exec(req.get("authorization"))?.[1];
  if (!token || req.get("origin") || req.get("sec-fetch-site") || req.get("cookie")) {
    throw new HttpError(403, "Run the command in the server terminal.");
  }
  return hashAgentToken(token);
}

export function agentRoutes() {
  const router = Router();
  router.use(rateLimit({ ...options, limit: 30, validate: { xForwardedForHeader: false } }));
  router.post("/enroll", validateBody(identity), async (req, res) => {
    const server = req.validatedBody.serverId;
    const invalid = new HttpError(401, "Setup code expired, invalid or already used. Generate a new command.");
    const record = await Enrollment.findOneAndDelete({ server, hash: bearer(req), expiresAt: { $gt: new Date() } });
    if (!record) throw invalid;
    const { hash, token } = generateAgentToken();
    const update = await Server.updateOne({
      _id: server, owner: record.owner, setupId: record._id, setupExpiresAt: { $gt: new Date() },
    }, {
      $set: { pendingTokenHash: hash, setupState: "enrolled" },
      $unset: { setupId: 1, setupExpiresAt: 1 },
    });
    if (!update.matchedCount) throw invalid;
    res.status(201).json({ agentToken: token });
  });
  router.post("/installation-status", validateBody(identity.extend({ state: z.literal("failed") })), async (req, res) => {
    const hash = bearer(req);
    const _id = req.validatedBody.serverId;
    const update = await Server.updateOne({ _id, pendingTokenHash: hash },
      { $set: { setupState: "failed" }, $unset: { pendingTokenHash: 1 } });
    if (!update.matchedCount) {
      const record = await Enrollment.findOneAndDelete({ server: _id, hash, expiresAt: { $gt: new Date() } });
      if (!record) throw new HttpError(401, "Invalid installation.");
      await Server.updateOne({ _id, owner: record.owner, setupId: record._id },
        { $set: { setupState: "failed" }, $unset: resetSetup });
    }
    res.sendStatus(204);
  });
  return router;
}

export function releaseRoutes() {
  const router = Router();
  if (previousRelease?.version === "1.0.0") {
    router.get("/agent/releases/1.0.0/install.sh", (_, res) => res.type("text/plain").send(previousRelease.script));
    router.get("/agent/releases/1.0.0/agent.zip", (_, res) => res.type("application/zip").send(previousRelease.archive));
  }
  if (release) {
    const root = "/agent/releases/" + release.version;
    router.get(["/install.sh", root + "/install.sh"], (_, res) => res.type("text/plain").send(release.script));
    router.get(root + "/agent.zip", (_, res) => res.type("application/zip").send(release.archive));
  }
  return router;
}
