import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { io as openSocket } from "socket.io-client";
import { createApp } from "../../src/app.js";
import { createSocketServer } from "../../src/sockets/socketServer.js";
import { generateToken, sessionCookie } from "../../src/utils/generateToken.js";
import { Server } from "../../src/models/Server.js";
import { Metric } from "../../src/models/Metric.js";
import { User } from "../../src/models/User.js";
import { runHealthChecks } from "../../src/jobs/healthCheckJob.js";
import { runAlertEvaluation } from "../../src/jobs/alertEvaluationJob.js";
import { Incident } from "../../src/models/Incident.js";
import { Monitor } from "../../src/models/Monitor.js";
import { HealthCheck } from "../../src/models/HealthCheck.js";
import { AlertRule } from "../../src/models/AlertRule.js";
import { ingestMetric } from "../../src/services/metricService.js";

const uri = process.env.TEST_MONGODB_URI;

test("combined release invariants", { skip: !uri, timeout: 60000 }, async t => {
  const dbName = "cloudpulse_test_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
  t.after(async () => {
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await Metric.init();
  const options = { frontendUrl: "http://localhost:3000", jwtSecret: randomUUID(), secureCookies: true };
  const app = createApp(options);
  const http = createServer(app);
  const io = createSocketServer(http, options);
  app.locals.io = io;
  t.after(() => io.close());
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  const origin = "http://127.0.0.1:" + http.address().port;
  const owner = await User.create({ email: "fixture@example.test", name: "Fixture", passwordHash: "fixture" });
  const session = () => sessionCookie + "=" + generateToken(owner.id, options.jwtSecret);
  const call = (path, cookie, body, method = body ? "POST" : "GET") => fetch(origin + "/api/v1" + path, {
    method, headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body),
  });

  await t.test("AUTH invalid input, expiry, secure cookies and invalid server details", async () => {
    for (const body of [{}, { name: "New", email: "invalid", password: randomUUID() },
      { name: "New", email: "new@example.test", password: "x" }])
      assert.equal((await call("/auth/register", "", body)).status, 400);
    const expired = jwt.sign({ sub: owner.id, exp: 1, iss: "cloudpulse", aud: "cloudpulse-web" }, options.jwtSecret);
    assert.equal((await call("/auth/me", sessionCookie + "=" + expired)).status, 401);
    assert.equal((await call("/servers", session(), { name: "" })).status, 400);
    const register = await call("/auth/register", "", { name: "Second", email: "second@example.test", password: randomUUID() });
    assert.equal(register.status, 201);
    assert.equal(/; Secure/i.test(register.headers.get("set-cookie")), true);
  });

  await t.test("AUTH-15 logout disconnects both sockets of one session only", async sub => {
    const a = session(), b = session();
    async function connect(cookie) {
      const { ticket } = await (await call("/auth/socket-ticket", cookie, {})).json();
      const client = openSocket(origin, { auth: { ticket }, transports: ["websocket"], reconnection: false, forceNew: true });
      sub.after(() => client.close());
      await once(client, "connect", { signal: AbortSignal.timeout(4000) });
      return client;
    }
    const tabs = await Promise.all([connect(a), connect(a), connect(b)]);
    assert.equal((await call("/auth/logout", a, {})).status, 204);
    await sleep(150);
    assert.deepEqual(tabs.map(s => s.connected), [false, false, true]);
  });

  const now = Date.now();
  const sample = (serverId, offset) => ({ serverId, timestamp: new Date(now + offset), cpuUsage: 0,
    memoryUsage: 10, diskUsage: 20, uptimeSeconds: 4, networkBytesSent: 0, networkBytesReceived: 0,
    hostname: offset === 0 ? "current" : "earlier" });

  const foreign = sessionCookie + "=" + generateToken((await User.findOne({ email: "second@example.test" })).id, options.jwtSecret);
  await t.test("monitor ignores superseded checks, recovers abandoned claims and handles removal", async () => {
    const cookie = session();
    const input = { url: "https://fixture.example.test", authorized: true, name: "fixture", failureThreshold: 1 };
    const { monitor } = await (await call("/monitors", cookie, input)).json();
    const path = "/monitors/" + monitor.id;
    assert.equal((await call(path, foreign, { name: "foreign" }, "PATCH")).status, 404);
    assert.equal((await call(path, cookie, { expectedStatus: 204 }, "PATCH")).status, 200);
    const result = { ok: true, statusCode: 204, latencyMs: 7, error: null };
    const release = Promise.withResolvers(), started = Promise.withResolvers();
    let calls = 0;
    const probe = async () => {
      if (++calls > 1) return result;
      started.resolve();
      await release.promise;
      return { ...result, ok: false, statusCode: 503, error: "unexpected_status" };
    };
    // Any worker in any batch can legitimately win the second claim.
    const slow = runHealthChecks(probe);
    await started.promise;
    await Monitor.updateOne({ _id: monitor.id }, { nextCheckAt: new Date(0) });
    await Promise.all([runHealthChecks(probe), runHealthChecks(probe)]);
    release.resolve();
    await slow;
    assert.equal(calls, 2);
    assert.equal((await Monitor.findById(monitor.id)).status, "up");
    assert.equal(await HealthCheck.countDocuments({ monitorId: monitor.id }), 1);
    const { checks } = await (await call(path + "/checks", cookie)).json();
    assert.equal(checks[0].latencyMs, 7);
    assert.equal((await call(path + "/checks", foreign)).status, 404);
    await Monitor.updateOne({ _id: monitor.id }, { nextCheckAt: new Date(0) });
    await runHealthChecks(async () => {
      assert.equal((await call(path, cookie, undefined, "DELETE")).status, 204);
      return result;
    });
    assert.equal(await HealthCheck.countDocuments({ monitorId: monitor.id }), 0);
    assert.equal(await Incident.countDocuments({ sourceId: monitor.id }), 0);
  });

  await t.test("threshold alerts are isolated and deduplicate concurrent evaluations", async () => {
    const cookie = session();
    const server = await Server.create({ owner, name: "thresholds", agentTokenHash: "active" });
    const agent = { _id: server.id, agentTokenHash: "active" };
    for (const metric of ["cpuUsage", "memoryUsage", "diskUsage"]) {
      const fields = { serverId: server.id, metric, name: metric, threshold: 80, consecutiveReadings: 1 };
      const { alert } = await (await call("/alerts", cookie, fields)).json();
      const path = "/alerts/" + alert.id;
      assert.equal((await call(path, foreign, { enabled: false }, "PATCH")).status, 404);
      assert.equal((await call(path, cookie, { threshold: 75 }, "PATCH")).status, 200);
      await AlertRule.updateOne({ _id: alert.id }, { evaluationLeaseUntil: new Date(0), evaluationLeaseId: "old" });
      await ingestMetric(agent, { ...sample(server.id, Date.now() - now), [metric]: 75 }, 30);
      await Promise.all([runAlertEvaluation(120), runAlertEvaluation(120)]);
      const incident = await Incident.findOne({ sourceId: alert.id });
      assert.equal(incident.status, "open");
      assert.equal(incident.notifications?.opened, undefined);
      assert.equal(await Incident.countDocuments({ sourceId: alert.id }), 1);
      await ingestMetric(agent, sample(server.id, Date.now() - now), 30);
      await runAlertEvaluation(120);
      assert.equal((await Incident.findById(incident.id)).status, "resolved");
      assert.equal((await call(path, cookie, { enabled: false }, "PATCH")).status, 200);
      assert.equal((await call(path, cookie, undefined, "DELETE")).status, 204);
    }
    const records = await (await call("/infrastructure-health", foreign)).json();
    assert.deepEqual(records.records, []);
    assert.equal((await call("/docker/" + server.id, foreign)).status, 404);
    assert.equal((await call("/servers/" + server.id + "/cloudwatch", foreign)).status, 404);
    const indexes = await Metric.listIndexes();
    assert.ok(indexes.some(i => i.unique && i.key.serverId === 1 && i.key.timestamp === -1));
    assert.ok(indexes.some(i => i.expireAfterSeconds === 0 && i.key.expiresAt === 1));
  });

  for (const kind of ["replacement", "legacy"]) {
    await t.test("SH-22 delayed " + kind + " preserves latest host metadata", async () => {
      const server = await Server.create({ owner, name: kind, agentTokenHash: "active", pendingTokenHash: "next" });
      const agent = { _id: server.id, agentTokenHash: "active" };
      await ingestMetric(agent, sample(server.id, 0), 30);
      if (kind === "legacy") await Server.updateOne({ _id: server.id }, { $unset: { lastSampleAt: 1 } });
      const incoming = kind === "legacy" ? agent : { _id: server.id, pendingTokenHash: "next" };
      const result = await ingestMetric(incoming, sample(server.id, -60000), 30);
      const saved = await Server.findById(server.id).select("+agentTokenHash");
      assert.equal(saved.detectedHostname, "current");
      assert.equal(result.historical, true);
      assert.equal(saved.agentTokenHash, kind === "legacy" ? "active" : "next");
      assert.equal(await Metric.countDocuments({ serverId: server.id }), 2);
    });
  }
});
