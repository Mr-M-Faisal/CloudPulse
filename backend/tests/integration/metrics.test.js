import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer as createHttpServer } from "node:http";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";
import { io as connectToSocket } from "socket.io-client";
import { createApp } from "../../src/app.js";
import { Server as RegisteredServer } from "../../src/models/Server.js";
import { generateAgentToken } from "../../src/utils/generateAgentToken.js";
import { Metric } from "../../src/models/Metric.js";
import { User } from "../../src/models/User.js";
import { emitMetric } from "../../src/sockets/metricSocket.js";
import { createSocketServer } from "../../src/sockets/socketServer.js";
import { generateToken, sessionCookie } from "../../src/utils/generateToken.js";

const testUri = process.env.TEST_MONGODB_URI;

test("agent ingestion, history, and live updates preserve server ownership", {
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
  const frontendUrl = "http://localhost:3000";
  let awsServerId;
  let cloudReads = 0;
  const cloudWatch = {
    isEnabledFor: (id) => id === awsServerId,
    async cpuHistory(id, range) {
      assert.equal(id, awsServerId);
      assert.equal(range, "6h");
      cloudReads++;
      return { available: true, points: [] };
    },
  };
  const apiServer = createHttpServer(createApp({
    frontendUrl,
    jwtSecret,
    secureCookies: false,
    metricRetentionDays: 2,
    cloudWatch,
    onMetricStored: (ownerId, reading) => emitMetric(io, ownerId, reading),
  }));
  const io = createSocketServer(apiServer, { frontendUrl, jwtSecret });
  apiServer.listen(0, "127.0.0.1");
  await once(apiServer, "listening");
  context.after(() => io.close());

  const base = `http://127.0.0.1:${apiServer.address().port}`;
  const url = `${base}/api/v1`;
  const users = await User.create([
    { name: "Owner", email: "owner@example.test", passwordHash: "socket-test-fixture" },
    { name: "Other Owner", email: "other@example.test", passwordHash: "socket-test-fixture" },
  ]);
  const ownerToken = generateToken(users[0].id, jwtSecret);
  const owner = `${sessionCookie}=${ownerToken}`;
  const otherOwner = `${sessionCookie}=${generateToken(users[1].id, jwtSecret)}`;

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
    // Seed an already-installed legacy agent without giving a browser its key.
    const { server } = await response.json();
    const { token, hash } = generateAgentToken();
    await RegisteredServer.updateOne({ _id: server.id }, { agentTokenHash: hash });
    return { server, agentToken: token };
  }

  async function socketTicket(cookie) {
    const response = await request("/auth/socket-ticket", { cookie, method: "POST" });
    assert.equal(response.status, 200);
    return (await response.json()).ticket;
  }

  async function openSocket(ticket, outcome, origin = frontendUrl) {
    const client = connectToSocket(base, {
      autoConnect: false, auth: { ticket }, reconnection: false, forceNew: true,
      transports: ["websocket"], extraHeaders: { Origin: origin },
    });
    context.after(() => client.disconnect());
    const event = once(client, outcome, { signal: AbortSignal.timeout(5000) });
    client.connect();
    await event;
    return client;
  }

  assert.equal((await request("/auth/socket-ticket", { method: "POST" })).status, 401);
  const ownerTicket = await socketTicket(owner);
  await openSocket(ownerToken, "connect_error");
  await openSocket(ownerTicket, "connect_error", "http://untrusted.example.test");
  const ownerSocket = await openSocket(ownerTicket, "connect");
  const otherSocket = await openSocket(await socketTicket(otherOwner), "connect");
  const ownerUpdates = [];
  const otherUpdates = [];
  ownerSocket.on("metric:updated", (reading) => ownerUpdates.push(reading));
  otherSocket.on("metric:updated", (reading) => otherUpdates.push(reading));

  const { server, agentToken } = await createServer(owner, "Worker");
  awsServerId = server.id;
  const other = await createServer(otherOwner, "Other worker");
  const timestamp = new Date(Date.now() - 60_000).toISOString();
  const sample = {
    serverId: server.id, timestamp, cpuUsage: 42.5, memoryUsage: 64, diskUsage: 19,
    networkBytesSent: 1024, networkBytesReceived: 1830, uptimeSeconds: 360,
  };
  const post = (body, token = agentToken) => request("/metrics", { token, body });
  const history = `/servers/${server.id}/metrics`;
  const cloud = `/servers/${server.id}/cloudwatch?range=6h`;
  assert.equal((await request(cloud)).status, 401);
  assert.equal((await request(cloud, { cookie: otherOwner })).status, 404);
  assert.equal(cloudReads, 0);
  assert.equal((await (await request(cloud, { cookie: owner })).json()).available, true);
  assert.equal(cloudReads, 1);

  assert.equal((await request("/metrics", { cookie: owner, body: sample })).status, 401);
  assert.equal((await post(sample, other.agentToken)).status, 401);
  assert.equal((await post({ ...sample, serverId: other.server.id })).status, 401);
  assert.equal((await post({ ...sample, cpuUsage: 101 })).status, 400);
  assert.equal((await post({ ...sample, networkBytesSent: 1.5 })).status, 400);
  assert.equal((await post({ ...sample, timestamp: new Date(Date.now() + 600_000).toISOString() })).status, 400);
  assert.equal((await post({ ...sample, timestamp: new Date(Date.now() - 3 * 86_400_000).toISOString() })).status, 400);

  const liveEvent = once(ownerSocket, "metric:updated", { signal: AbortSignal.timeout(5000) });
  const deliveries = await Promise.all(Array.from({ length: 4 }, () => post(sample)));
  const [reading] = await liveEvent;
  assert.equal(reading.serverId, server.id);
  assert.equal(reading.cpuUsage, sample.cpuUsage);
  assert.equal(reading.agentTokenHash, undefined);
  assert.equal(reading.expiresAt, undefined);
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
  await delay(100);
  assert.equal(ownerUpdates.length, 1);
  assert.deepEqual(otherUpdates, []);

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

  const chart = `${history}/chart`;
  assert.equal((await request(chart, { cookie: otherOwner })).status, 404);
  assert.equal((await request(`${chart}?range=90d`, { cookie: owner })).status, 400);
  const bucket = Math.floor(Date.now() / 60_000) * 60_000 - 120_000;
  const firstSample = new Date(bucket + 10_000).toISOString();
  const lastSample = new Date(bucket + 20_000).toISOString();
  assert.equal((await post({ ...sample, timestamp: firstSample, cpuUsage: 20 })).status, 201);
  assert.equal((await post({ ...sample, timestamp: lastSample, cpuUsage: 80, networkBytesSent: 2000 })).status, 201);
  const chartData = await (await request(chart, { cookie: owner })).json();
  const bucketPoint = chartData.points.find((point) => Date.parse(point.timestamp) === bucket);
  assert.equal(bucketPoint.cpuUsage, 50);
  assert.equal(bucketPoint.networkBytesSent, 2000);
  assert.equal(bucketPoint.sampleTime, lastSample);
  assert.equal(chartData.latest.timestamp, newest);
  assert.equal(chartData.bucketMinutes, 1);
  const weekly = await (await request(`${chart}?range=7d`, { cookie: owner })).json();
  assert.equal(weekly.bucketMinutes, 60);

  assert.equal((await request(`/servers/${server.id}`, { cookie: owner, method: "DELETE" })).status, 204);
  assert.equal((await request(history, { cookie: owner })).status, 404);
  assert.equal((await post(sample)).status, 401);
});
