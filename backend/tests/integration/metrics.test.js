import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../../src/app.js";
import { Metric } from "../../src/models/Metric.js";
import { generateToken, sessionCookie } from "../../src/utils/generateToken.js";

const testUri = process.env.TEST_MONGODB_URI;

test("agent ingestion authenticates, deduplicates, and protects history", {
  skip: testUri ? false : "Set TEST_MONGODB_URI to run against MongoDB.",
}, async (context) => {
  const dbName = `cloudpulse_test_${randomUUID().replaceAll("-", "")}`;
  await mongoose.connect(testUri, { dbName, serverSelectionTimeoutMS: 5000 });
  context.after(async () => {
    try {
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await Metric.init();

  const jwtSecret = randomBytes(36).toString("hex");
  const apiServer = createApp({
    frontendUrl: "http://localhost:3000",
    jwtSecret,
    secureCookies: false,
    metricRetentionDays: 2,
  }).listen(0, "127.0.0.1");
  await once(apiServer, "listening");
  context.after(() => new Promise((resolve) => apiServer.close(resolve)));

  const url = `http://127.0.0.1:${apiServer.address().port}/api/v1`;
  const session = () => `${sessionCookie}=${generateToken(new mongoose.Types.ObjectId().toString(), jwtSecret)}`;
  const owner = session();
  const otherOwner = session();

  function request(path, { body, cookie, token, method = body ? "POST" : "GET" } = {}) {
    return fetch(url + path, {
      method,
      headers: {
        ...(cookie && { Cookie: cookie }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async function createServer(cookie, name) {
    const response = await request("/servers", { cookie, body: { name, hostname: "worker.example.test" } });
    assert.equal(response.status, 201);
    return response.json();
  }

  const { server, agentToken } = await createServer(owner, "Worker");
  const other = await createServer(otherOwner, "Other worker");
  const timestamp = new Date(Date.now() - 60_000).toISOString();
  const sample = {
    serverId: server.id, timestamp, cpuUsage: 42.5, memoryUsage: 64, diskUsage: 19,
    networkBytesSent: 1024, networkBytesReceived: 1830, uptimeSeconds: 360,
  };
  const post = (body, token = agentToken) => request("/metrics", { token, body });
  const history = `/servers/${server.id}/metrics`;

  assert.equal((await request("/metrics", { cookie: owner, body: sample })).status, 401);
  assert.equal((await post(sample, other.agentToken)).status, 401);
  assert.equal((await post({ ...sample, serverId: other.server.id })).status, 401);
  assert.equal((await post({ ...sample, cpuUsage: 101 })).status, 400);
  assert.equal((await post({ ...sample, networkBytesSent: 1.5 })).status, 400);
  assert.equal((await post({ ...sample, timestamp: new Date(Date.now() + 600_000).toISOString() })).status, 400);
  assert.equal((await post({ ...sample, timestamp: new Date(Date.now() - 3 * 86_400_000).toISOString() })).status, 400);

  const deliveries = await Promise.all(Array.from({ length: 4 }, () => post(sample)));
  assert.deepEqual(deliveries.map(({ status }) => status).sort(), [200, 200, 200, 201]);
  assert.equal(await Metric.countDocuments({ serverId: server.id }), 1);

  const finding = await request(`/servers/${server.id}`, { cookie: owner });
  const { server: updated } = await finding.json();
  assert.equal(updated.status, "online");
  assert.ok(updated.lastSeenAt);
  const duplicate = await post({ ...sample, cpuUsage: 2 });
  assert.equal(duplicate.status, 200);
  assert.deepEqual(await duplicate.json(), { status: "duplicate" });
  const afterRetry = await request(`/servers/${server.id}`, { cookie: owner });
  assert.equal((await afterRetry.json()).server.lastSeenAt, updated.lastSeenAt);

  const stored = await Metric.findOne({ serverId: server.id });
  assert.equal(stored.expiresAt.getTime() - stored.timestamp.getTime(), 2 * 86_400_000);
  assert.equal(stored.cpuUsage, sample.cpuUsage);

  const newest = new Date(Date.now() - 30_000).toISOString();
  assert.equal((await post({ ...sample, timestamp: newest })).status, 201);
  assert.equal((await request(history, { token: agentToken })).status, 401);
  assert.equal((await request(history, { cookie: otherOwner })).status, 404);
  assert.equal((await request(`${history}?limit=1001`, { cookie: owner })).status, 400);

  const page = await (await request(`${history}?limit=1`, { cookie: owner })).json();
  assert.equal(page.metrics.length, 1);
  assert.equal(page.metrics[0].timestamp, newest);
  assert.equal(page.nextBefore, newest);
  assert.equal(page.metrics[0].expiresAt, undefined);
  assert.equal(page.metrics[0].agentTokenHash, undefined);
  const older = await (await request(`${history}?before=${encodeURIComponent(page.nextBefore)}`, { cookie: owner })).json();
  assert.equal(older.metrics.length, 1);
  assert.equal(older.metrics[0].timestamp, timestamp);
  assert.equal(older.nextBefore, null);

  assert.equal((await request(`/servers/${server.id}`, { cookie: owner, method: "DELETE" })).status, 204);
  assert.equal((await request(history, { cookie: owner })).status, 404);
  assert.equal((await post(sample)).status, 401);
});
