// Run only against a disposable standalone mongod. No external requests.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { setTimeout as wait } from "node:timers/promises";
import { io as client } from "socket.io-client";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { createSocketServer } from "../src/sockets/socketServer.js";
import { emitMetric } from "../src/sockets/metricSocket.js";
import { generateAgentToken } from "../src/utils/generateAgentToken.js";
import { sessionCookie, generateToken, generateSocketTicket, verifyToken } from "../src/utils/generateToken.js";
import { Server } from "../src/models/Server.js";
import { User } from "../src/models/User.js";
import { Metric } from "../src/models/Metric.js";
import { AlertRule } from "../src/models/AlertRule.js";
import { runAlertEvaluation } from "../src/jobs/alertEvaluationJob.js";
import { runOfflineDetection } from "../src/jobs/offlineDetectionJob.js";
const uri = process.env.TEST_MONGODB_URI;
assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:\d+$/);
const seconds = Number(process.argv[2] || 120);
assert.ok(Number.isInteger(seconds) && seconds >= 0 && seconds <= 3600);
const dbName = "qa_" + randomUUID().replaceAll("-", "");
const config = { jwtSecret: randomUUID(), frontendUrl: "http://localhost:3000" };
const http = createServer(createApp({ ...config, onMetricStored: (owner, row) => emitMetric(io, owner, row) }));
const io = createSocketServer(http, config);
const lag = monitorEventLoopDelay({ resolution: 10 });
const started = Date.now();
let peak = 0, pool = 0, commands = 0, milliseconds = 0, sent = 0, events = 0, errors = 0;
const clients = [];
const seen = new Set();
const summary = value => console.log(JSON.stringify(value));
await mongoose.connect(uri, { dbName, monitorCommands: true, maxPoolSize: 20, serverSelectionTimeoutMS: 5000 });
try {
  await Promise.all(Object.values(mongoose.models).map(m => m.init()));
  const db = mongoose.connection.getClient();
  db.on("connectionCheckedOut", () => { peak = Math.max(peak, ++pool); });
  db.on("connectionCheckedIn", () => pool--);
  db.on("commandSucceeded", e => { commands++; milliseconds += e.duration; });
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  const base = "http://127.0.0.1:" + http.address().port;
  const owners = await User.insertMany(Array.from({ length: 50 }, (_, i) =>
    ({ name: "QA", email: "owner" + i + "@example.test", passwordHash: "unused" })));
  const sessions = owners.map(u => generateToken(u.id, config.jwtSecret));
  const credentials = Array.from({ length: 105 }, generateAgentToken);
  const hosts = await Server.insertMany(credentials.map(({ hash }, i) =>
    ({ name: "host" + i, agentTokenHash: hash, owner: owners[i % 50]._id })));
  await AlertRule.create({ owner: owners[0]._id, serverId: hosts[0]._id, metric: "cpuUsage", name: "QA",
    threshold: 90, consecutiveReadings: 2, evaluationStartedAt: new Date() });
  const cpu = process.cpuUsage();
  lag.enable();
  async function round(users, agents, step, endurance) {
    if (process.memoryUsage().rss > 512 * 1048576 || Date.now() - started > (seconds + 120) * 1000)
      throw Error("Stop condition reached");
    const begin = performance.now(), times = [], prior = events;
    for (let i = 0; i < users; i++) {
      const ticket = generateSocketTicket(verifyToken(sessions[i], config.jwtSecret), config.jwtSecret);
      const socket = client(base, { auth: { ticket }, forceNew: true, reconnection: false, transports: ["websocket"] });
      clients.push(socket);
      socket.on("metric:updated", row => {
        const key = row.serverId + ":" + row.timestamp;
        if (seen.has(key) || !hosts.some(h => h.id === row.serverId && h.owner.equals(owners[i]._id))) errors++;
        seen.add(key);
        events++;
      });
    }
    await Promise.all(clients.map(s => once(s, "connect", { signal: AbortSignal.timeout(10000) })));
    async function request(path, i, body) {
      const before = performance.now();
      const r = await fetch(base + "/api/v1/" + path, {
        signal: AbortSignal.timeout(10000), method: body ? "POST" : "GET",
        headers: body ? { authorization: "Bearer " + credentials[i].token, "content-type": "application/json" }
          : { cookie: sessionCookie + "=" + sessions[i] },
        body: JSON.stringify(body),
      });
      await r.arrayBuffer();
      if (r.status !== (body ? 201 : 200)) throw Error("Unexpected HTTP " + r.status);
      times.push(performance.now() - before);
    }
    const selected = Array.from({ length: agents }, (_, j) => Math.floor(j / users) * 50 + j % users);
    await Promise.all(selected.map(i => request("metrics", i, {
      serverId: hosts[i].id, timestamp: new Date().toISOString(), cpuUsage: 10, diskUsage: 20, memoryUsage: 30,
      networkBytesReceived: step, networkBytesSent: step, uptimeSeconds: step,
    })));
    sent += agents;
    await Promise.all(Array.from({ length: users }, async (_, i) => {
      for (const path of ["servers", "servers/" + hosts[i].id + "/metrics/chart", "incidents"]) await request(path, i);
    }));
    await runAlertEvaluation(120);
    await runOfflineDetection({ afterSeconds: 120, emailEnabled: false });
    for (let i = 0; i < 50 && events - prior < agents; i++) await wait(20);
    assert.equal(events - prior, agents);
    assert.equal(errors, 0);
    const sockets = io.engine.clientsCount;
    clients.splice(0).forEach(s => s.close());
    for (let i = 0; i < 50 && io.engine.clientsCount; i++) await wait(20);
    assert.equal(io.engine.clientsCount, 0);
    times.sort((a,b) => a-b);
    const elapsed = performance.now() - begin;
    summary({ step, endurance, users, agents, sockets, requests: times.length, elapsedMs: Math.round(elapsed),
      p95: Math.round(times[Math.ceil(times.length * .95)-1]), rssMiB: Math.round(process.memoryUsage().rss/1048576),
      heapMiB: Math.round(process.memoryUsage().heapUsed/1048576), activePool: pool,
      timers: process.getActiveResourcesInfo().filter(k => k === "Timeout").length });
    seen.clear();
  }
  let step = 0;
  for (const [users, agents] of [[1,1],[5,10],[10,25],[25,50],[50,100]]) {
    await round(users, agents, ++step, false);
  }
  const begin = Date.now();
  while (Date.now() - begin < seconds * 1000) {
    await wait(Math.min(10000, Math.max(0, seconds * 1000 - (Date.now() - begin))));
    await round(5,10,++step,true);
  }
  assert.equal(await Metric.countDocuments(), sent);
  const usage = process.cpuUsage(cpu);
  summary({ seconds: (Date.now()-started)/1000, soakSeconds: (Date.now()-begin)/1000, sent, events, errors,
    peak, commands, dbMs: milliseconds/commands, loopP95: lag.percentile(95)/1e6,
    cpuSeconds: (usage.user + usage.system)/1e6 });
} finally {
  lag.disable();
  clients.forEach(s => s.close());
  await io.close();
  if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
