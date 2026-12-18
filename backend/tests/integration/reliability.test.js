import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import mongoose from "mongoose";
import { SMTPServer } from "smtp-server";
import { createApp } from "../../src/app.js";
import { runAlertEvaluation } from "../../src/jobs/alertEvaluationJob.js";
import { runHealthChecks } from "../../src/jobs/healthCheckJob.js";
import { runNotifications } from "../../src/jobs/notificationJob.js";
import { runOfflineDetection } from "../../src/jobs/offlineDetectionJob.js";
import { HealthCheck } from "../../src/models/HealthCheck.js";
import { Incident } from "../../src/models/Incident.js";
import { Server as RegisteredServer } from "../../src/models/Server.js";
import { generateAgentToken } from "../../src/utils/generateAgentToken.js";
import { Metric } from "../../src/models/Metric.js";
import { Monitor } from "../../src/models/Monitor.js";
import { Server } from "../../src/models/Server.js";
import { User } from "../../src/models/User.js";
import { createIncidentMailer } from "../../src/services/emailService.js";
import { isPublicAddress, probeEndpoint } from "../../src/services/endpointProbe.js";
import { generateToken, sessionCookie } from "../../src/utils/generateToken.js";

test("endpoint probes pin public DNS responses and skip redirects", async () => {
  assert.equal(isPublicAddress("127.0.0.1"), false);
  assert.equal(isPublicAddress("::ffff:10.0.0.1"), false);
  assert.equal(isPublicAddress("fd00::1"), false);
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("2606:4700::1111"), true);

  const request = () => assert.fail("A private destination reached the transport.");
  const direct = await probeEndpoint({ url: "http://127.0.0.1/" }, { request });
  assert.equal(direct.error, "blocked_address");
  const unsafe = await probeEndpoint({ url: "https://health.example.test/" }, {
    lookup: async () => [{ address: "8.8.8.8", family: 4 }, { address: "192.168.0.10", family: 4 }],
    request,
  });
  assert.equal(unsafe.error, "blocked_address");

  let calls = 0;
  const redirect = await probeEndpoint({ url: "https://health.example.test/" }, {
    lookup: async () => [{ address: "8.8.8.8", family: 4 }],
    request: async (url, address) => {
      calls++;
      assert.equal(url.hostname, "health.example.test");
      assert.equal(address.address, "8.8.8.8");
      return 302;
    },
  });
  assert.equal(calls, 1);
  assert.equal(redirect.error, "unexpected_status");
});

const testUri = process.env.TEST_MONGODB_URI;

test("reliability jobs track owned incidents and deliver SMTP alerts and recoveries", {
  skip: testUri ? false : "Set TEST_MONGODB_URI to run against MongoDB.",
}, async (context) => {
  await mongoose.connect(testUri, {
    dbName: `cloudpulse_test_${randomUUID().replaceAll("-", "")}`,
    serverSelectionTimeoutMS: 5000,
  });
  context.after(async () => {
    try {
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await Promise.all([Incident.init(), Monitor.init(), Metric.init()]);

  const secret = randomBytes(36).toString("hex");
  const frontendUrl = "http://localhost:3000";
  const api = createApp({ frontendUrl, jwtSecret: secret, secureCookies: false }).listen(0, "127.0.0.1");
  await once(api, "listening");
  context.after(() => new Promise((resolve) => api.close(resolve)));
  const url = `http://127.0.0.1:${api.address().port}/api/v1`;
  const owner = await User.create({ name: "Owner", email: "owner@example.test", passwordHash: "test" });
  const cookie = `${sessionCookie}=${generateToken(owner.id, secret)}`;
  const foreignCookie = `${sessionCookie}=${generateToken(new mongoose.Types.ObjectId().toString(), secret)}`;

  function request(path, { body, session = cookie, token, method = body ? "POST" : "GET" } = {}) {
    return fetch(url + path, {
      method,
      headers: {
        ...(session && { Cookie: session }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body && JSON.stringify(body),
    });
  }

  const monitorFields = { name: "Public API", url: "https://api.example.test/health", emailEnabled: true };
  assert.equal((await request("/monitors", { body: monitorFields })).status, 400);
  assert.equal((await request("/monitors", { body: {
    ...monitorFields, url: "http://127.0.0.1:5000/health", authorized: true,
  } })).status, 400);
  const monitorResponse = await request("/monitors", { body: { ...monitorFields, authorized: true } });
  assert.equal(monitorResponse.status, 201);
  const { monitor } = await monitorResponse.json();
  const monitorPath = `/monitors/${monitor.id}`;
  assert.equal((await request(monitorPath, { method: "PATCH", body: { enabled: false }, session: foreignCookie })).status, 404);
  assert.equal((await request(`${monitorPath}/checks`, { session: foreignCookie })).status, 404);
  const forceCheck = async (ok) => {
    await Monitor.updateOne({ _id: monitor.id }, { $set: { nextCheckAt: new Date(0) } });
    await runHealthChecks(async () => ({
      ok, statusCode: ok ? 200 : 503, latencyMs: 18, error: ok ? null : "unexpected_status",
    }));
  };
  await forceCheck(false);
  assert.equal(await Incident.countDocuments({ sourceId: monitor.id }), 0);
  await forceCheck(false);
  await forceCheck(false);
  assert.equal(await Incident.countDocuments({ sourceId: monitor.id, status: "open" }), 1);
  const incident = await Incident.findOne({ sourceId: monitor.id });
  assert.equal((await request(`/incidents/${incident.id}/acknowledge`, { method: "PATCH", session: foreignCookie })).status, 404);
  const acknowledged = await request(`/incidents/${incident.id}/acknowledge`, { method: "PATCH" });
  assert.ok((await acknowledged.json()).incident.acknowledgedAt);
  await forceCheck(true);
  assert.equal(await Incident.countDocuments({ sourceId: monitor.id, status: "resolved" }), 1);
  assert.equal(await HealthCheck.countDocuments({ monitorId: monitor.id }), 4);

  const serverResponse = await request("/servers", { body: { name: "Worker", hostname: "worker.example.test" } });
  const { server } = await serverResponse.json();
  const { token: agentToken, hash } = generateAgentToken();
  await RegisteredServer.updateOne({ _id: server.id }, { agentTokenHash: hash });
  const offlineConfig = { afterSeconds: 120, emailEnabled: true };
  await runOfflineDetection(offlineConfig);
  assert.equal(await Incident.countDocuments({ sourceId: server.id }), 0);
  const alertFields = { name: "High CPU", serverId: server.id, metric: "cpuUsage", threshold: 80, emailEnabled: true };
  assert.equal((await request("/alerts", { body: alertFields, session: foreignCookie })).status, 404);
  const alertResponse = await request("/alerts", { body: alertFields });
  assert.equal(alertResponse.status, 201);
  const { alert } = await alertResponse.json();

  let sequence = 0;
  function reading(cpuUsage) {
    return {
      serverId: server.id, timestamp: new Date(Date.now() - 1000 + sequence++).toISOString(),
      cpuUsage, memoryUsage: 20, diskUsage: 20, networkBytesSent: 0, networkBytesReceived: 0, uptimeSeconds: 1000,
    };
  }
  const postMetric = (body) => request("/metrics", { body, token: agentToken, session: null });
  assert.equal((await postMetric(reading(85))).status, 201);
  await runAlertEvaluation(120);
  assert.equal(await Incident.countDocuments({ sourceId: alert.id }), 0);
  assert.equal((await postMetric(reading(90))).status, 201);
  const recovered = reading(30);
  assert.equal((await postMetric(recovered)).status, 201);
  await runAlertEvaluation(120);
  await runAlertEvaluation(120);
  assert.equal(await Incident.countDocuments({ sourceId: alert.id, status: "resolved" }), 1);

  const before = await Server.findById(server.id);
  for (const offset of [5000, 4000]) {
    const delayed = { ...reading(95), timestamp: new Date(Date.now() - offset).toISOString() };
    assert.equal((await postMetric(delayed)).status, 201);
    assert.equal((await postMetric(delayed)).status, 200);
  }
  await runAlertEvaluation(120);
  assert.equal(await Incident.countDocuments({ sourceId: alert.id }), 1);
  const after = await Server.findById(server.id);
  assert.deepEqual(after.lastSeenAt, before.lastSeenAt);
  assert.deepEqual(after.lastSampleAt, before.lastSampleAt);

  const stale = new Date(Date.now() - 121_000);
  await Metric.updateOne({ serverId: server.id, timestamp: recovered.timestamp }, { $set: { receivedAt: stale } });
  await Server.updateOne({ _id: server.id }, { $set: { lastSeenAt: stale } });
  const changes = [];
  await runOfflineDetection({ ...offlineConfig, onStatus: (item) => changes.push(item.status) });
  await runOfflineDetection(offlineConfig);
  assert.equal(await Incident.countDocuments({ sourceId: server.id, status: "open" }), 1);
  assert.equal((await postMetric(recovered)).status, 200);
  assert.equal((await Server.findById(server.id)).status, "offline");
  assert.equal((await postMetric(reading(20))).status, 201);
  await runOfflineDetection(offlineConfig);
  assert.equal((await Server.findById(server.id)).status, "online");
  assert.equal(await Incident.countDocuments({ sourceId: server.id, status: "resolved" }), 1);
  assert.deepEqual(changes, ["offline"]);

  const emails = [];
  const smtp = new SMTPServer({
    authOptional: true,
    disabledCommands: ["AUTH", "STARTTLS"],
    onData(stream, session, accept) {
      const chunks = [];
      stream.on("data", (chunk) => chunks.push(chunk));
      stream.on("end", () => {
        emails.push({ recipient: session.envelope.rcptTo[0].address, text: Buffer.concat(chunks).toString("utf8") });
        accept();
      });
    },
  });
  await new Promise((resolve) => smtp.listen(0, "127.0.0.1", resolve));
  context.after(() => new Promise((resolve) => smtp.close(resolve)));
  const mailer = createIncidentMailer({
    SMTP_HOST: "127.0.0.1", SMTP_PORT: smtp.server.address().port,
    SMTP_FROM: "cloudpulse@example.test", FRONTEND_URL: frontendUrl,
  });

  await runNotifications(async () => { throw new Error("temporary SMTP failure"); });
  const queued = await Incident.findOne({ sourceId: monitor.id });
  assert.equal(queued.notifications.opened.attempts, 1);
  assert.equal(queued.notifications.opened.status, "queued");
  assert.equal(queued.notifications.resolved.attempts, 0);
  await Incident.updateMany({}, { $set: { "notifications.opened.nextAttemptAt": new Date(0) } });
  await runNotifications(mailer);
  await runNotifications(mailer);
  assert.equal(emails.length, 6);
  assert.ok(emails.every(({ recipient }) => recipient === owner.email));
  assert.ok(emails.slice(0, 3).every(({ text }) => text.includes(".opened@cloudpulse.local")));
  assert.ok(emails.slice(3).every(({ text }) => text.includes(".resolved@cloudpulse.local")));
  assert.equal(await Incident.countDocuments({ "notifications.opened.status": "sent", "notifications.resolved.status": "sent" }), 3);
  await Incident.updateOne({ _id: incident.id }, { $set: {
    "notifications.opened": { status: "sending", attempts: 5, nextAttemptAt: new Date(0) },
    "notifications.resolved": { status: "queued", attempts: 0, nextAttemptAt: new Date(0) },
  } });
  const deliveries = [];
  await runNotifications(async (_, event) => { deliveries.push(event); return true; });
  assert.deepEqual(deliveries, ["resolved"]);
  assert.equal((await Incident.findById(incident.id)).notifications.opened.status, "failed");

  const page = await request("/servers?page=1&limit=1");
  assert.equal(page.headers.get("x-content-type-options"), "nosniff");
  assert.ok(page.headers.get("x-request-id"));
  const result = await page.json();
  assert.equal(result.more, false);
  assert.equal(result.servers[0].id, server.id);
  assert.ok(!JSON.stringify(result).includes(hash));
  assert.equal((await request("/servers?limit=101")).status, 400);
  for (let i = 0; i < 30; i++) {
    assert.equal((await request("/monitors", { body: {}, session: foreignCookie })).status, 400);
  }
  assert.equal((await request("/monitors", { body: {}, session: foreignCookie })).status, 429);
  assert.equal((await request("/monitors", { body: {} })).status, 400);
  const retryPath = "/incidents/" + incident.id + "/email/resolved/retry";
  await Incident.updateOne({ _id: incident.id }, { $set: {
    "notifications.resolved": { status: "queued", attempts: 0, nextAttemptAt: new Date(0) },
  } });
  await runNotifications(async () => { throw Object.assign(new Error("private"), { responseCode: 550 }); });
  assert.equal((await Incident.findById(incident.id)).notifications.resolved.reason, "PROVIDER_REJECTED");
  assert.equal((await request(retryPath, { method: "POST", session: foreignCookie })).status, 404);
  const retries = await Promise.all([1, 2].map(() => request(retryPath, { method: "POST" })));
  assert.deepEqual(retries.map(r => r.status).sort(), [202, 404]);
  let sends = 0;
  await Promise.all([1, 2].map(() => runNotifications(async () => { sends++; return true; })));
  assert.equal(sends, 1);
  const ownerIncidents = await request("/incidents?status=resolved");
  assert.equal((await ownerIncidents.json()).incidents.length, 3);
  assert.deepEqual(await (await request("/incidents", { session: foreignCookie })).json(), { incidents: [] });
});
