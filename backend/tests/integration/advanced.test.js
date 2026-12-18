import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { randomUUID, randomBytes, createHmac } from "node:crypto";
import mongoose from "mongoose";
import { createApp } from "../../src/app.js";
import { generateToken, sessionCookie } from "../../src/utils/generateToken.js";
import { Account, Budget } from "../../src/models/Insights.js";
import { Run, Project, reconcile } from "../../src/routes/deliveries.js";
import { syncCost, evaluateBudget } from "../../src/routes/costs.js";
import { Incident } from "../../src/models/Incident.js";

test(
  "encrypted provider project, webhook ownership, reconciliation, budgets and isolation",
  { skip: !process.env.TEST_MONGODB_URI },
  async (t) => {
    await mongoose.connect(process.env.TEST_MONGODB_URI, {
      dbName: "advanced_" + randomUUID().replaceAll("-", ""),
    });
    t.after(async () => {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    const jwtSecret = randomBytes(48).toString("hex");
    const owner = new mongoose.Types.ObjectId(),
      foreign = new mongoose.Types.ObjectId();
    const server = createApp({ frontendUrl: "http://localhost:3000", jwtSecret }).listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    const local = global.fetch;
    const call = (path, body, user = owner, method = body ? "POST" : "GET", headers = {}) =>
      local("http://127.0.0.1:" + server.address().port + "/api/v1" + path, {
        method,
        body: body ? JSON.stringify(body) : undefined,
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie + "=" + generateToken(user.toString(), jwtSecret),
          ...headers,
        },
      });
    process.env.INTEGRATIONS_KEY_1 = randomBytes(32).toString("hex");
    const token = randomUUID(),
      hook = randomUUID();
    const session = { provider: "github", token };
    let unavailable = false;
    let conclusion = "failure";
    t.mock.method(global, "fetch", async (url) => {
      assert.equal(url.origin, "https://api.github.com");
      if (unavailable) return new Response("", { status: 503 });
      if (url.pathname === "/user/repos") return Response.json([{ id: 42, full_name: "owner/demo" }]);
      return Response.json({
        workflow_runs: [
          { id: 8, created_at: new Date(Date.now() - 50000), updated_at: new Date(), conclusion },
        ],
      });
    });
    const body = {
      ...session,
      hook,
      remote: "42",
      branch: "",
      workflow: "",
      servers: [],
      monitors: [],
      environment: "dev",
      policy: { failures: 1, minutes: 0, rate: 0, degradation: 0, emailEnabled: false },
    };
    assert.equal((await call("/deployments", { ...body, remote: "43" })).status, 404);
    assert.equal((await call("/deployments", body)).status, 204);
    const project = await Project.findOne({ owner }).select("+credential +hook");
    assert.ok(!JSON.stringify(project).includes(token));
    assert.ok(!JSON.stringify(project).includes(hook));
    assert.equal((await (await call("/deployments", null, foreign)).json()).runs.length, 0);
    assert.equal(await Incident.countDocuments({ status: "open", sourceType: "pipeline" }), 1);
    const rotate = "/deployments/" + project.id + "/credentials";
    assert.equal((await call(rotate, { token }, foreign, "PUT")).status, 404);
    assert.equal((await call(rotate, { token: randomUUID() }, owner, "PUT")).status, 204);
    const webhook = "/webhooks/github/" + project.id;
    const payload = { repository: { id: 42 }, workflow_run: { id: 8 } };
    const headers = {
      "x-github-event": "workflow_run",
      "x-github-delivery": randomUUID(),
      "x-hub-signature-256":
        "sha256=" + createHmac("sha256", hook).update(JSON.stringify(payload)).digest("hex"),
    };
    assert.equal((await call(webhook, payload)).status, 401);
    for (let i = 0; i < 2; i++)
      assert.equal((await call(webhook, payload, owner, "POST", headers)).status, 202);
    assert.equal(await mongoose.models.HookReceipt.countDocuments(), 1);
    unavailable = true;
    await assert.rejects(reconcile({ _id: project.id, owner }), { status: 503 });
    assert.ok((await Project.findById(project.id)).error);
    assert.equal(await Run.countDocuments(), 1);
    unavailable = false;
    conclusion = "success";
    await reconcile({ _id: project.id, owner });
    assert.equal(await Run.countDocuments(), 1);
    assert.equal((await Project.findById(project.id)).error, null);
    assert.equal(await Incident.countDocuments({ sourceType: "pipeline", status: "resolved" }), 1);
    await Run.updateOne({ project: project.id }, { updated: new Date(Date.now() + 120000) });
    conclusion = "failure";
    await reconcile({ _id: project.id, owner });
    assert.equal((await Run.findOne()).status, "successful");
    const rid = (await Run.findOne()).id;
    assert.equal((await call("/deployments/runs/" + rid, null, foreign)).status, 404);
    assert.equal((await call("/deployments/runs/" + rid)).status, 200);
    assert.equal((await call("/deployments/" + project.id, null, owner, "DELETE")).status, 204);
    assert.equal(await Project.countDocuments(), 0);
    const a = await Account.create({
      owner,
      account: "123456789012",
      enabled: true,
      next: new Date(0),
      lease: new Date(0),
      cooldown: new Date(0),
    });
    const scope = { owner, _id: a.id };
    const data = { unit: "USD", current: 80, month: "2026-01" };
    const budget = await Budget.create({
      owner,
      connection: a.id,
      name: "Monthly",
      currency: "USD",
      amount: 100,
      warning: 75,
      critical: 90,
    });
    await syncCost(scope, true, async () => data);
    await assert.rejects(
      syncCost(scope, true, async () => data),
      /cooling/,
    );
    await evaluateBudget(await Budget.findById(budget.id), data);
    assert.equal(await Incident.countDocuments({ sourceType: "budget" }), 1);
    await Account.updateOne(scope, { cooldown: new Date(0) });
    await assert.rejects(
      syncCost(scope, true, async () => {
        throw new Error("throttled");
      }),
      /retained/,
    );
    const retained = await Account.findOne(scope);
    assert.equal(retained.cache.current, 80);
    assert.ok(retained.error);
    await Account.updateOne(scope, { cooldown: new Date(0) });
    await assert.rejects(syncCost(scope, true, async () => { throw { name: "AccessDeniedException" }; }));
    assert.equal((await Account.findOne(scope)).blocked, true);
    let contacted = false;
    await Account.updateOne(scope, { next: new Date(0) });
    await assert.rejects(syncCost(scope, false, async () => { contacted = true; }));
    assert.equal(contacted, false);
    await evaluateBudget(await Budget.findById(budget.id), { ...data, current: 101 });
    await evaluateBudget(await Budget.findById(budget.id), { ...data, current: 102 });
    assert.equal(await Incident.countDocuments({ sourceType: "budget" }), 2);
    assert.equal(await Incident.countDocuments({ sourceType: "budget", status: "open" }), 1);
    assert.equal((await call("/costs/" + a.id, null, foreign)).status, 404);
    assert.equal((await call("/costs/" + a.id, null, owner, "DELETE")).status, 204);
    assert.equal(await Budget.countDocuments(), 0);
    const host = await mongoose.models.Server.create({
      owner,
      name: "Host",
      status: "online",
      lastSeenAt: new Date(),
    });
    const now = Date.now();
    await mongoose.models.Metric.insertMany(
      Array.from({ length: 15 }, (_, i) => ({
        serverId: host.id,
        timestamp: new Date(now - (i + 1) * 60000),
        receivedAt: new Date(),
        expiresAt: new Date(now + 86400000),
        cpuUsage: 99,
        memoryUsage: 30,
        diskUsage: 40,
        networkBytesSent: 0,
        networkBytesReceived: 0,
        uptimeSeconds: 30,
      })),
    );
    const route = "/infrastructure-health";
    const health = await (await call(route)).json();
    assert.ok(health.records[0].score < 90);
    assert.equal(health.records[0].advice[0].key, "cpu pressure");
    const key = host.id + ":cpu pressure";
    for (let i = 0; i < 2; i++) assert.equal((await call(route + "/acknowledge", { key })).status, 204);
    assert.deepEqual((await (await call(route)).json()).hidden, [key]);
    const others = await (await call(route, null, foreign)).json();
    assert.deepEqual(others.records, []);
    assert.deepEqual(others.hidden, []);
  },
);
