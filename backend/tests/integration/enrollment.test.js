import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../../src/app.js";
import { Server } from "../../src/models/Server.js";
import { Enrollment } from "../../src/models/Enrollment.js";
import { generateToken, sessionCookie } from "../../src/utils/generateToken.js";
import { hashAgentToken } from "../../src/utils/generateAgentToken.js";
import { checkPublished, release } from "../../src/services/agentRelease.js";
import { runOfflineDetection } from "../../src/jobs/offlineDetectionJob.js";

import { loadEnv } from "../../src/config/env.js";

const uri = process.env.TEST_MONGODB_URI;
const jwtSecret = randomBytes(48).toString("hex");
const config = { jwtSecret, frontendUrl: "http://localhost:3000", publicApiUrl: "https://api.example.test/api/v1" };

async function listen(t) {
  const http = createApp(config).listen(0, "127.0.0.1");
  await once(http, "listening");
  t.after(() => new Promise(resolve => http.close(resolve)));
  return "http://127.0.0.1:" + http.address().port;
}

test("release is verified and only the pinned files are served", async t => {
  const base = await listen(t);
  assert.ok(release);
  for(const name of ["install.sh","agent.zip"]) assert.equal((await fetch(base+"/agent/releases/1.0.0/"+name)).status,200);
  const path = base + "/agent/releases/" + release.version;
  for (const [name, bytes] of [["install.sh", release.script], ["agent.zip", release.archive]]) {
    assert.deepEqual(Buffer.from(await (await fetch(path + "/" + name)).arrayBuffer()), bytes);
  }
  for (const name of ["/agent/releases/latest/agent.zip", "/agent/releases/0.0.0/install.sh", "/agent/releases/1.0.0/.env"]) {
    assert.equal((await fetch(base + name)).status, 404);
  }
});

test("production preflight refuses unavailable or tampered assets and hostile URL configuration", async t => {
  const env = { MONGODB_URI: "mongodb://localhost/test", JWT_SECRET: jwtSecret };
  for (const value of ["http://test/api/v1", "https://name:pass@host/api/v1", "https://host/api/v1?key=x", "https://host/;sh"]) {
    assert.throws(() => loadEnv({ ...env, PUBLIC_API_URL: value }));
  }
  const mocked = t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(url.origin, "https://api.example.test");
    assert.equal(options.redirect, "error");
    return new Response(url.pathname.endsWith(".zip") ? release.archive : release.script);
  });
  await checkPublished(config.publicApiUrl);
  mocked.mock.mockImplementation(async () => new Response("truncated"));
  await assert.rejects(checkPublished(config.publicApiUrl), { status: 503 });
  mocked.mock.mockImplementation(async () => new Response("", { status: 404 }));
  await assert.rejects(checkPublished(config.publicApiUrl), { status: 503 });
});

test("owner isolation, one-time exchange, staged rotation, cancellation and revocation", { skip: !uri }, async t => {
  await mongoose.connect(uri, { dbName: "cp_setup_" + randomUUID().replaceAll("-", "") });
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  await Enrollment.init();
  assert.ok((await Enrollment.collection.indexes()).some(i => i.expireAfterSeconds === 0));
  const logged = t.mock.method(console, "error", () => {});
  const api = await listen(t) + "/api/v1";
  const cookie = () => sessionCookie + "=" + generateToken(new mongoose.Types.ObjectId().toString(), jwtSecret);
  const owner = cookie(), stranger = cookie();
  const call = (path, body, session, token, method = body ? "POST" : "GET") => fetch(api + path, {
    method, body: JSON.stringify(body), headers: {
      "Content-Type": "application/json", ...(session && { Cookie: session }), ...(token && { Authorization: "Bearer " + token }),
    },
  });
  const { server, agentToken } = await (await call("/servers", { name: "Private host" }, owner)).json();
  assert.equal(server.hostname, null);
  assert.equal(agentToken, undefined);
  const serverId = server.id;
  const path = "/servers/" + serverId, issue = path + "/enrollment";
  const status = async () => (await (await call(path + "/installation-status", undefined, owner)).json()).server;
  const generate = async (replace = false) => {
    const response = await call(issue, { replace }, owner);
    assert.equal(response.status, 201);
    assert.match(response.headers.get("cache-control"), /no-store/);
    const result = await response.json();
    assert.equal(result.agentToken, undefined);
    assert.ok(new Date(result.expiresAt) > Date.now() + 590000);
    assert.ok(result.command.includes(release.scriptHash) && result.command.includes(release.packageHash));
    const code = result.command.match(/ ([\w-]{43}) \|/)[1];
    const record = await Enrollment.findOne({ hash: hashAgentToken(code) }).select("+hash");
    assert.ok(record && !JSON.stringify(record).includes(code));
    assert.ok(!JSON.stringify(await status()).includes(code));
    return code;
  };
  const enroll = token => call("/agent/enroll", { serverId }, null, token);
  assert.equal((await call(issue, {})).status, 401);
  assert.equal((await call(issue, {}, stranger)).status, 404);
  assert.equal((await call(path + "/installation-status", undefined, stranger)).status, 404);
  assert.equal((await call(path + "/agent", undefined, stranger, null, "DELETE")).status, 404);
  const expired = await generate();
  await Enrollment.updateOne({ server: serverId }, { expiresAt: new Date(0) });
  assert.equal((await enroll(expired)).status, 401);
  const interrupted = await generate();
  assert.equal((await call("/agent/installation-status", { serverId, state: "failed" }, null, interrupted)).status, 204);
  assert.equal((await enroll(interrupted)).status, 401);
  const stale = await generate(), code = await generate();
  assert.equal((await enroll(stale)).status, 401);
  assert.equal((await enroll("Z".repeat(43))).status, 401);
  assert.equal((await call("/agent/enroll", { serverId }, owner, code)).status, 403);
  const attempts = await Promise.all([enroll(code), enroll(code)]);
  assert.deepEqual(attempts.map(r => r.status).sort(), [201, 401]);
  assert.equal((await enroll(code)).status, 401);
  const key = (await attempts.find(r => r.ok).json()).agentToken;
  assert.ok(!JSON.stringify(await status()).includes(key));
  assert.equal((await call("/agent/installation-status", { serverId, state: "online" }, null, key)).status, 400);
  assert.equal((await status()).lastSeenAt, null);
  assert.equal((await call("/agent/installation-status", { serverId, state: "failed" }, null, key)).status, 204);
  assert.equal((await status()).setupState, "failed");
  const submit = token => call("/metrics", {
    serverId, timestamp: new Date().toISOString(), cpuUsage: 12, memoryUsage: 33, diskUsage: 44,
    networkBytesSent: 23, networkBytesReceived: 28, uptimeSeconds: 75, hostname: "node01", agentVersion: "1.0.0",
  }, null, token);
  assert.equal((await submit(key)).status, 401);
  const working = (await (await enroll(await generate())).json()).agentToken;
  assert.equal((await submit(working)).status, 201);
  assert.equal((await status()).status, "online");
  assert.equal((await status()).hostname, "node01");
  assert.equal((await call(issue, {}, owner)).status, 409);
  const container = {id:"a".repeat(64),name:"web",image:"app:1",state:"running",systemTotal:1e17};
  const docker="/docker/"+serverId;
  const report=(items,offset)=>call("/docker/samples",{serverId,state:"ok",items,collected:Math.floor(Date.now()/1000)+offset},null,working);
  assert.equal((await call("/docker/samples",{serverId,state:"ok",items:[]},null,"bad")).status,401);
  assert.equal((await report([{...container,memory:-1}],-130)).status,400);
  assert.equal((await report([container],-120)).status,201);
  assert.equal((await report([container],-121)).status,200);
  assert.equal((await call(docker,undefined,stranger)).status,404);
  assert.equal((await call(docker+"/rules",{name:"web",cpu:90,memory:90,restarts:3,cooldown:5,emailEnabled:false},owner,null,"PUT")).status,204);
  assert.equal((await report([],-60)).status,201);
  assert.equal(await mongoose.models.Incident.countDocuments({sourceType:"docker",status:"open"}),1);
  assert.equal((await report([container],0)).status,201);
  assert.equal(await mongoose.models.Incident.countDocuments({sourceType:"docker",status:"resolved"}),1);
  const history=await call(docker+"/history/"+container.id,undefined,owner);
  assert.equal(history.status,200);
  assert.equal((await history.json()).length,2);
  const cancelled = await generate(true);
  await call(issue, undefined, owner, null, "DELETE");
  assert.equal((await enroll(cancelled)).status, 401);
  const replacement = (await (await enroll(await generate(true))).json()).agentToken;
  assert.equal((await submit(working)).status, 201);
  assert.equal((await status()).setupState, "enrolled");
  assert.equal((await submit(replacement)).status, 201);
  assert.equal((await submit(working)).status, 401);
  assert.equal((await call(path + "/agent", undefined, owner, null, "DELETE")).status, 204);
  assert.equal((await submit(replacement)).status, 401);
  await runOfflineDetection({ afterSeconds: 120 });
  assert.equal((await status()).status, "revoked");
  assert.ok(await Server.exists({ _id: serverId }));
  let response;
  for (let i = 0; i < 13; i++) response = await call(issue, {}, owner);
  assert.equal(response.status, 429);
  assert.equal(logged.mock.callCount(), 0);
});
