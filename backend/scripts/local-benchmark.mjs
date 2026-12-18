// Local fixture only. No provider calls, jobs or external Mongo hosts.
import { randomUUID, randomBytes } from "node:crypto";
import { once } from "node:events";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { availableParallelism } from "node:os";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { Server } from "../src/models/Server.js";
import { Metric } from "../src/models/Metric.js";
import { AlertRule } from "../src/models/AlertRule.js";
import { Incident } from "../src/models/Incident.js";
import { generateAgentToken } from "../src/utils/generateAgentToken.js";
import { runAlertEvaluation } from "../src/jobs/alertEvaluationJob.js";

const uri = "mongodb://127.0.0.1:28457";
if (process.env.TEST_MONGODB_URI !== uri) throw Error("Requires isolated loopback TEST_MONGODB_URI");
const dbName = "cp_bench_" + randomUUID().replaceAll("-", "");
const start = performance.now();
await mongoose.connect(uri, {
  dbName,
  monitorCommands: true,
  serverSelectionTimeoutMS: 5000,
  maxPoolSize: 20,
});
const api = createApp({
  jwtSecret: randomBytes(48).toString("hex"),
  frontendUrl: "http://localhost:3000",
}).listen(0, "127.0.0.1");
try {
  await once(api, "listening");
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  console.log("cpus", availableParallelism(), "initMs", Math.round(performance.now() - start));
  let commands = 0,
    cookie;
  mongoose.connection.getClient().on("commandStarted", () => commands++);
  async function request(path, body, token) {
    const r = await fetch("http://127.0.0.1:" + api.address().port + "/api/v1" + path, {
      method: body ? "POST" : "GET",
      signal: AbortSignal.timeout(10000),
      headers: {
        ...(body && { "content-type": "application/json" }),
        ...(token ? { authorization: "Bearer " + token } : cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw Error("HTTP " + r.status + " at " + path);
    if (r.headers.has("set-cookie")) cookie = r.headers.get("set-cookie").split(";")[0];
    return r.text();
  }
  const login = { email: "bench@example.test", password: randomUUID() };
  const owner = JSON.parse(await request("/auth/register", { name: "Fixture", ...login })).user.id;
  const agents = Array.from({ length: 100 }, generateAgentToken);
  const hosts = await Server.insertMany(
    agents.map(({ hash }, i) => ({ owner, agentTokenHash: hash, name: "Host " + i })),
  );
  const id = hosts[0].id,
    detail = "/servers/" + id;
  const values = {
    cpuUsage: 0,
    memoryUsage: 47,
    diskUsage: 52,
    uptimeSeconds: 90,
    networkBytesReceived: 20,
    networkBytesSent: 30,
  };
  const now = Date.now();
  await Metric.insertMany(
    Array.from({ length: 1440 }, (_, i) => ({
      ...values,
      serverId: id,
      timestamp: new Date(now - (i + 1) * 30000),
      receivedAt: new Date(now - (i + 1) * 30000),
      expiresAt: new Date(now + 86400000),
    })),
  );
  await Incident.insertMany(
    Array.from({ length: 1000 }, (_, i) => ({
      owner,
      serverId: id,
      sourceId: id,
      sourceType: "offline",
      title: "Fixture",
      detail: "Test",
      openedAt: new Date(now - i * 1000),
      status: "resolved",
    })),
  );
  const plan = await Incident.find({ owner, status: "resolved" })
    .sort({ openedAt: -1, _id: -1 })
    .limit(100)
    .explain("executionStats");
  const stats = plan.executionStats;
  console.log(
    "incident keys/docs/sort",
    stats.totalKeysExamined,
    stats.totalDocsExamined,
    JSON.stringify(stats.executionStages).includes('"SORT"'),
  );
  const size = await Metric.aggregate([{ $limit: 1 }, { $project: { bytes: { $bsonSize: "$$ROOT" } } }]);
  console.log("metricBSON", size[0].bytes);
  const lag = monitorEventLoopDelay({ resolution: 10 });
  lag.enable();
  let checkedOut = 0, peak = 0, latency = 0, completed = 0;
  const driver = mongoose.connection.getClient();
  driver.on("connectionCheckedOut", () => { peak = Math.max(peak, ++checkedOut); });
  driver.on("connectionCheckedIn", () => checkedOut--);
  driver.on("commandSucceeded", event => { latency += event.duration; completed++; });
  const collection = await mongoose.connection.db.command({ collStats: Metric.collection.name });
  console.log("indexBytes", collection.totalIndexSize, "avgBson", collection.avgObjSize);
  async function measure(label, n, width, work) {
    const cpu = process.cpuUsage(),
      t = performance.now(),
      before = commands;
    let bytes = 0;
    const times = [];
    for (let i = 0; i < n; i += width) {
      if (process.memoryUsage().rss > 512 * 1024 ** 2 || performance.now() - start > 120000)
        throw Error("Local resource budget reached");
      await Promise.all(
        Array.from({ length: width }, async (_, j) => {
          const s = performance.now(),
            result = await work(j);
          times.push(performance.now() - s);
          bytes += Buffer.byteLength(result || "");
        }),
      );
    }
    const elapsed = performance.now() - t,
      used = process.cpuUsage(cpu);
    times.sort((a, b) => a - b);
    const q = (p) => times[Math.ceil(n * p) - 1];
    console.log(
      label,
      [
        n,
        elapsed,
        times.reduce((a, b) => a + b) / n,
        q(0.5),
        q(0.95),
        n >= 100 ? q(0.99) : "-",
        (n * 1000) / elapsed,
        bytes / n,
        (commands - before) / n,
        (used.user + used.system) / elapsed / 10,
        process.memoryUsage().rss / 1048576,
      ]
        .map((v) => (typeof v === "number" ? +v.toFixed(2) : v))
        .join("|"),
    );
  }
  await measure("firstLogin", 1, 1, () => request("/auth/login", login));
  await measure("login", 3, 1, () => request("/auth/login", login));
  for (const width of [1, 10, 25, 50, 100])
    await measure("post" + width, width * 3, width, (j) =>
      request(
        "/metrics",
        { ...values, serverId: hosts[j].id, timestamp: new Date().toISOString() },
        agents[j].token,
      ),
    );
  for (const [k, path] of Object.entries({
    me: "/auth/me",
    list: "/servers",
    detail,
    latest: detail + "/metrics?limit=1",
    chart: detail + "/metrics/chart",
    monitors: "/monitors",
    incidents: "/incidents?status=resolved",
    docker: "/docker/" + id,
    delivery: "/deployments",
    costs: "/costs",
    health: "/infrastructure-health",
  })) {
    await measure("first-" + k, 1, 1, () => request(path));
    await measure(k, 20, 1, () => request(path));
  }
  await AlertRule.create({
    name: "Test",
    serverId: id,
    owner,
    metric: "cpuUsage",
    threshold: 80,
    consecutiveReadings: 2,
    evaluationStartedAt: new Date(),
  });
  await measure("idleRule", 20, 1, () => runAlertEvaluation(120));
  lag.disable();
  console.log("loopP95ms", lag.percentile(95) / 1e6, "poolPeak", peak, "dbMeanMs", latency / completed);
} finally {
  api.close();
  if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
