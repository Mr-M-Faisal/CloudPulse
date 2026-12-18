// Only run on disposable GitHub-hosted Linux VMs via the manual release workflow.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID, randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { setTimeout as sleep } from "node:timers/promises";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { runOfflineDetection } from "../src/jobs/offlineDetectionJob.js";
import { checkPublished } from "../src/services/agentRelease.js";

assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
assert.match(process.env.TEST_MONGODB_URI, /^mongodb:\/\/127\.0\.0\.1:\d+$/);
const origin = "https://127.0.0.1:18443";
const api = origin + "/api/v1";
await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName: "installer_" + randomUUID().replaceAll("-", "") });
const server = createServer({
  key: readFileSync(process.env.RUNNER_TEMP + "/local.key"),
  cert: readFileSync(process.env.NODE_EXTRA_CA_CERTS),
}, createApp({ frontendUrl: origin, jwtSecret: randomBytes(48).toString("hex"), publicApiUrl: api, secureCookies: true }));
server.listen(18443, "127.0.0.1");
await once(server, "listening");
let cookie;
async function request(path, data, method = data ? "POST" : "GET") {
  const res = await fetch(api + path, {
    method, headers: { "Content-Type": "application/json", ...(cookie && { cookie }) }, body: JSON.stringify(data),
  });
  assert.ok(res.ok, path + " HTTP " + res.status);
  cookie ??= res.headers.get("set-cookie").split(";")[0];
  if (res.status !== 204) return res.json();
}
const ctl = action => execFileSync("sudo", ["systemctl", action, "cloudpulse-agent"], { stdio: "ignore" });
try {
  await checkPublished(api);
  await request("/auth/register", { name: "Local Test", email: "isolated@example.test", password: randomUUID() });
  const { server: host } = await request("/servers", { name: "Disposable Linux" });
  const path = "/servers/" + host.id;
  const status = async () => (await request(path)).server.status;
  async function install(replace) {
    const { command } = await request(path + "/enrollment", { replace });
    // Run the exact command via stdin. Never print it to the workflow log or argv.
    const child = spawn("bash", [], { stdio: ["pipe", "inherit", "inherit"] });
    child.stdin.end(command + "\n");
    const [code] = await once(child, "exit");
    assert.equal(code, 0);
    assert.equal(await status(), "online");
    ctl("is-enabled");
    ctl("is-active");
  }
  await install(false);
  await install(true);
  // The workflow already runs a disposable MongoDB service in Docker.
  const helper = "/opt/cloudpulse-agent/current/docker-monitor.sh";
  const toggleDocker = mode => execFileSync("sudo", ["bash", helper, mode], { stdio: "ignore" });
  toggleDocker("enable");
  try {
    let observed = false;
    for (let i = 0; i < 65; i++) {
      await sleep(2000);
      const { latest } = await request("/docker/" + host.id);
      if (latest?.state === "ok" && latest.items.some(c => c.state === "running")) {
        observed = true;
        break;
      }
    }
    assert.ok(observed, "Expected sanitized inventory from the systemd timer");
    assert.equal(await status(), "online");
  } finally {
    toggleDocker("disable");
  }
  ctl("stop");
  await runOfflineDetection({ afterSeconds: 30, emailEnabled: false }, new Date(Date.now() + 60000));
  assert.equal(await status(), "offline");
  ctl("restart");
  for (let i = 0; i < 30 && await status() !== "online"; i++) await sleep(1000);
  assert.equal(await status(), "online");
  const { metrics } = await request(path + "/metrics");
  assert.ok(metrics.length >= 3);
  execFileSync("sudo", ["bash", "/opt/cloudpulse-agent/current/uninstall.sh", "--confirm"]);
  await request(path + "/agent", undefined, "DELETE");
  assert.equal(await status(), "revoked");
  assert.ok((await request(path + "/metrics")).metrics.length >= 3);
} finally {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
