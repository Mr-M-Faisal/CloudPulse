// Local integration test only. No sudo, system service, or external requests.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:https";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { runOfflineDetection } from "../src/jobs/offlineDetectionJob.js";

const { TEST_MONGODB_URI, TEST_PYTHON, NODE_EXTRA_CA_CERTS, TEST_TLS_KEY } = process.env;
assert.match(TEST_MONGODB_URI, /^mongodb:\/\/127\.0\.0\.1:\d+$/);
const root = mkdtempSync(join(tmpdir(), "agent-check-"));
const config = join(root, "agent.env");
const base = "https://127.0.0.1:18443";
const api = base + "/api/v1";
const server = createServer({ key: readFileSync(TEST_TLS_KEY), cert: readFileSync(NODE_EXTRA_CA_CERTS) },
  createApp({ publicApiUrl: api, secureCookies: true, frontendUrl: base, jwtSecret: randomBytes(48).toString("hex") }));
const run = async (args, input = "") => {
  const child = spawn(TEST_PYTHON, args, { env: { ...process.env, SSL_CERT_FILE: NODE_EXTRA_CA_CERTS, DISK_PATH: root },
    stdio: ["pipe", "ignore", "inherit"] });
  child.stdin.end(input);
  const [code] = await once(child, "exit");
  return code;
};
await mongoose.connect(TEST_MONGODB_URI, { dbName: "isolated_" + randomUUID().replaceAll("-", "") });
try {
  server.listen(18443, "127.0.0.1");
  await once(server, "listening");
  let cookie;
  const call = async (path, body, method = body ? "POST" : "GET") => {
    const res = await fetch(api + path, { method, body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", ...(cookie && { cookie }) } });
    assert.ok(res.ok, path + " HTTP " + res.status);
    cookie ??= res.headers.get("set-cookie").split(";")[0];
    return res.status !== 204 && res.json();
  };
  await call("/auth/register", { name: "Loopback", email: "loopback@example.test", password: randomUUID() });
  const { server: host } = await call("/servers", { name: "Temporary host" });
  const path = "/servers/" + host.id;
  const { command } = await call(path + "/enrollment", {});
  const code = command.match(/ ([\w-]{43}) \|/)[1];
  assert.equal(await run(["agent/enroll.py", api, host.id, config, "enroll"], code + "\n"), 0);
  const sample = () => run(["agent/agent.py", "--once", "--env-file", config]);
  assert.equal(await sample(), 0);
  assert.equal((await call(path)).server.status, "online");
  await runOfflineDetection({ afterSeconds: 30, emailEnabled: false }, new Date(Date.now() + 60000));
  assert.equal((await call(path)).server.status, "offline");
  assert.equal(await sample(), 0);
  assert.equal((await call(path)).server.status, "online");
  await call(path + "/agent", undefined, "DELETE");
  assert.equal(await sample(), 3);
  assert.equal((await call(path + "/metrics")).metrics.length, 2);
  console.log("Verified HTTPS release preflight, Python enrollment, readings, offline detection, recovery, revocation and history.");
} finally {
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  rmSync(root, { recursive: true, force: true });
}
