import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { createApp } from "../../src/app.js";
import { generateToken, sessionCookie } from "../../src/utils/generateToken.js";
import { Run, Project, reconcile } from "../../src/routes/deliveries.js";
import { runNotifications } from "../../src/jobs/notificationJob.js";
import { Incident } from "../../src/models/Incident.js";
import { Server } from "../../src/models/Server.js";
import { Monitor } from "../../src/models/Monitor.js";
import { HealthCheck } from "../../src/models/HealthCheck.js";
import { Metric } from "../../src/models/Metric.js";

test(
  "delivery sync connects host charts, endpoint history and incident recovery without changing telemetry",
  { skip: !process.env.TEST_MONGODB_URI },
  async (t) => {
    await mongoose.connect(process.env.TEST_MONGODB_URI, {
      dbName: "correlation_" + randomUUID().replaceAll("-", ""),
    });
    t.after(async () => {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    const jwtSecret = randomBytes(48).toString("hex");
    process.env.INTEGRATIONS_KEY_1 = randomBytes(32).toString("hex");
    const owner = new mongoose.Types.ObjectId(),
      other = new mongoose.Types.ObjectId();
    const server = createApp({ frontendUrl: "http://localhost:3000", jwtSecret }).listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    const request = global.fetch;
    const call = (path, user = owner, method = "GET", body) =>
      request("http://127.0.0.1:" + server.address().port + "/api/v1" + path, {
        method,
        body: JSON.stringify(body),
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie + "=" + generateToken(user.toString(), jwtSecret),
        },
      });
    const now = Date.now();
    const host = await Server.create({ owner, name: "Host", lastSeenAt: new Date(now), status: "online" });
    const monitor = await Monitor.create({
      owner,
      name: "API",
      url: "https://example.test",
      intervalSeconds: 60,
      failureThreshold: 2,
      nextCheckAt: new Date(now),
    });
    const minute = 60000;
    const samples = Array.from({ length: 40 }, (_, i) => new Date(now - (40 - i) * minute));
    const end = now - 21 * minute;
    await Metric.insertMany(
      samples.map((timestamp) => ({
        serverId: host.id,
        timestamp,
        receivedAt: timestamp,
        expiresAt: new Date(now + 86400000),
        cpuUsage: timestamp < end ? 20 : 60,
        memoryUsage: 40,
        diskUsage: 50,
        networkBytesSent: 1,
        networkBytesReceived: 1,
        uptimeSeconds: 10,
      })),
    );
    await HealthCheck.insertMany(
      samples.map((checkedAt) => ({
        monitorId: monitor.id,
        checkedAt,
        ok: true,
        latencyMs: checkedAt < end ? 100 : 150,
      })),
    );
    const releases = [{ uid: "release-a", state: "READY", created: end - minute, ready: end }];
    t.mock.method(global, "fetch", async (url) => {
      assert.equal(url.origin, "https://api.vercel.com");
      if (url.pathname === "/v9/projects") return Response.json({ projects: [{ name: "App", id: "app" }] });
      assert.equal(url.pathname, "/v6/deployments");
      return Response.json({ deployments: releases });
    });
    const body = {
      provider: "vercel",
      token: randomUUID(),
      remote: "app",
      branch: "",
      workflow: "",
      servers: [host.id],
      monitors: [monitor.id],
      environment: "production",
      policy: { failures: 1, minutes: 0, rate: 0, degradation: 25, emailEnabled: true },
    };
    assert.equal((await call("/deployments", other, "POST", body)).status, 404);
    assert.equal((await call("/deployments", owner, "POST", body)).status, 204);
    const project = await Project.findOne({ owner });
    const run = await Run.findOne({ project: project.id });
    assert.ok(run);
    const detail = "/deployments/runs/" + run.id + "?minutes=15";
    const comparison = await (await call(detail)).json();
    assert.equal(comparison.overlap, false);
    assert.deepEqual(
      comparison.rows.map((r) => [r.field, r.before, r.after, r.change]),
      [
        ["cpuUsage", 20, 60, 200],
        ["memoryUsage", 40, 40, 0],
        ["latencyMs", 100, 150, 50],
      ],
    );
    const chart = "/servers/" + host.id + "/metrics/chart?range=1h";
    assert.equal((await call(chart, other)).status, 404);
    assert.equal((await call(detail, other)).status, 404);
    const data = await (await call(chart)).json();
    assert.deepEqual(
      data.markers.map((m) => m._id),
      [run.id],
    );
    assert.equal(data.points.length, 40);
    const delivered = [];
    const notify = async (incident, event) => {
      delivered.push([incident.sourceType, event]);
      return true;
    };
    await reconcile({ owner, _id: project.id });
    await runNotifications(notify);
    assert.deepEqual(delivered, [["pipeline", "opened"]]);
    assert.equal(await Incident.countDocuments({ owner, status: "open" }), 1);
    releases.push({ uid: "release-b", state: "READY", created: now - 5 * minute, ready: now - 4 * minute });
    await reconcile({ owner, _id: project.id });
    await runNotifications(notify);
    assert.deepEqual(delivered, [
      ["pipeline", "opened"],
      ["pipeline", "resolved"],
    ]);
    assert.equal((await call("/deployments/" + project.id, owner, "DELETE")).status, 204);
    const after = await (await call(chart)).json();
    assert.deepEqual(after.markers, []);
    assert.deepEqual(after.points, data.points);
    assert.equal(await HealthCheck.countDocuments({ monitorId: monitor.id }), 40);
  },
);
