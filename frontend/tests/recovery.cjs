// Run with a local production Next build only. This fixture owns its API and database.
const engines = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const { randomUUID } = require("node:crypto");
const { createServer } = require("node:http");
const { once } = require("node:events");
const { setTimeout: wait } = require("node:timers/promises");
const assert = require("node:assert/strict");
const mongoose = require("../../backend/node_modules/mongoose");
const { createApp } = require("../../backend/src/app.js");
const { createSocketServer } = require("../../backend/src/sockets/socketServer.js");
const { emitMetric } = require("../../backend/src/sockets/metricSocket.js");
const { runHealthChecks } = require("../../backend/src/jobs/healthCheckJob.js");
const { runAlertEvaluation } = require("../../backend/src/jobs/alertEvaluationJob.js");
const { generateAgentToken } = require("../../backend/src/utils/generateAgentToken.js");
const { Monitor } = require("../../backend/src/models/Monitor.js");
const { Server } = require("../../backend/src/models/Server.js");

async function run() {
  const uri = process.env.TEST_MONGODB_URI;
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:\d+$/);
  const site = "http://127.0.0.1:18303";
  const dbName = "qa_ui_" + randomUUID().replaceAll("-", "");
  const options = { frontendUrl: site, jwtSecret: randomUUID(), secureCookies: false };
  const app = createApp({ ...options, onMetricStored: (id, row) => emitMetric(io, id, row) });
  const http = createServer(app);
  const io = createSocketServer(http, options);
  app.locals.io = io;
  let browser;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
  try {
    http.listen(18503, "127.0.0.1");
    await once(http, "listening");
    const engine = process.env.CP_BROWSER || "chrome";
    browser = ["firefox", "webkit"].includes(engine)
      ? await engines[engine].launch()
      : await engines.chromium.launch({ executablePath: process.env.CHROME_PATH });
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const go = path => page.goto(site + path, { waitUntil: "domcontentloaded" });
    const button = name => page.getByRole("button", { name, exact: true });
    const input = name => page.locator('form [name="' + name + '"]').first();
    const user = { name: "Quality Fixture", email: randomUUID() + "@example.test", password: randomUUID() };
    const logout = async () => {
      await page.getByRole("button", { name: /^Profile menu/ }).click();
      await button("Sign out").click();
      await page.waitForURL(site + "/login");
    };
    for (const path of ["/register", "/login"]) {
      await go(path);
      if (path === "/register") await input("name").fill(user.name);
      await input("email").fill(user.email);
      await input("password").fill(user.password);
      await button(path === "/register" ? "Create account" : "Sign in").click();
      await page.waitForURL(site + "/dashboard");
      if (path === "/register") await logout();
    }
    console.log("J1 browser authentication passed");
    await go("/monitors");
    await input("name").fill("Quality probe");
    await input("url").fill("https://qa.example.test/health");
    await input("authorized").check();
    await input("failureThreshold").fill("1");
    await button("Add monitor").click();
    await page.getByText("Quality probe", { exact: true }).first().waitFor();
    const check = async ok => {
      await Monitor.updateOne({ name: "Quality probe" }, { nextCheckAt: new Date(0) });
      await runHealthChecks(async () => ({ ok, statusCode: ok ? 200 : 503, latencyMs: 22, error: ok ? null : "unexpected_status" }));
      await go("/incidents?status=" + (ok ? "resolved" : "open"));
      await page.getByRole("heading", { name: "Quality probe is unavailable" }).waitFor();
    };
    await check(false);
    await check(true);
    console.log("J4 endpoint failure and recovery passed");
    const response = await page.request.post(site + "/api/v1/servers", { data: { name: "QA server " + "x".repeat(40) } });
    const { server } = await response.json();
    const credentials = generateAgentToken();
    await Server.updateOne({ _id: server.id }, { agentTokenHash: credentials.hash });
    await go("/alerts");
    await input("name").fill("QA threshold");
    await input("serverId").selectOption(server.id);
    await input("metric").selectOption("cpuUsage");
    await input("consecutiveReadings").fill("1");
    await button("Add rule").click();
    await page.getByText("QA threshold", { exact: true }).first().waitFor();
    for (const cpuUsage of [95, 10]) {
      const reading = await fetch("http://127.0.0.1:18503/api/v1/metrics", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + credentials.token },
        body: JSON.stringify({ cpuUsage, memoryUsage: 0, diskUsage: 20, networkBytesSent: 0, networkBytesReceived: 0,
          serverId: server.id, timestamp: new Date(Date.now() - (cpuUsage > 80 ? 60000 : 0)).toISOString(), uptimeSeconds: cpuUsage > 80 ? 1174 : 1234 }),
      });
      assert.equal(reading.status, 201);
      await runAlertEvaluation(120);
      await go("/incidents?status=" + (cpuUsage > 80 ? "open" : "resolved"));
      await page.getByRole("heading", { name: "QA threshold" }).waitFor();
    }
    console.log("J5 threshold and resolution passed");
    const count = async n => {
      for (let i = 0; i < 100 && io.engine.clientsCount !== n; i++) await wait(100);
      assert.equal(io.engine.clientsCount, n);
    };
    await go("/servers/" + server.id);
    await page.getByText("Live", { exact: true }).waitFor();
    await require("./responsive.cjs").responsive(page);
    const other = await page.context().newPage();
    await other.goto(site + "/dashboard");
    await count(2);
    await other.close();
    await count(1);
    await page.context().setOffline(true);
    io.disconnectSockets(true);
    await page.getByText("Reconnecting", { exact: true }).waitFor();
    assert.ok(page.url().includes("/servers/"));
    await page.context().setOffline(false);
    await page.getByText("Live", { exact: true }).waitFor();
    await count(1);
    await logout();
    await count(0);
    console.log("J6-J7 offline recovery and multi-tab cleanup passed");
  } finally {
    await browser?.close();
    await io.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}
run().catch(error => {
  console.error(error.name, error.stack.split("\n").filter(line => /recovery|responsive/.test(line)).slice(0, 2));
  process.exitCode = 1;
});
