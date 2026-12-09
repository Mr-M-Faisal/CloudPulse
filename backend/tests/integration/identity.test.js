import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { test } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createApp } from "../../src/app.js";
import { Server } from "../../src/models/Server.js";
import { User } from "../../src/models/User.js";

const testUri = process.env.TEST_MONGODB_URI;
const frontendOrigin = "http://localhost:3000";

test("accounts and registered servers are isolated by session ownership", {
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
  await User.init();

  const httpServer = createApp({
    frontendUrl: frontendOrigin,
    jwtSecret: randomBytes(48).toString("hex"),
    secureCookies: false,
  }).listen(0, "127.0.0.1");
  await once(httpServer, "listening");
  context.after(() => new Promise((resolve) => httpServer.close(resolve)));

  const api = `http://127.0.0.1:${httpServer.address().port}/api/v1`;

  function request(path, { method = "GET", cookie, body, origin = frontendOrigin } = {}) {
    return fetch(`${api}${path}`, {
      method,
      headers: {
        Origin: origin,
        ...(cookie && { Cookie: cookie }),
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  const password = "local-test-password-2026";
  const first = { name: "First Owner", email: "OWNER@Example.test", password };
  const register = await request("/auth/register", { method: "POST", body: first });
  assert.equal(register.status, 201);
  const cookieHeader = register.headers.get("set-cookie");
  assert.match(cookieHeader, /HttpOnly/i);
  assert.match(cookieHeader, /SameSite=Lax/i);
  const firstCookie = cookieHeader.split(";")[0];
  const { user } = await register.json();
  assert.deepEqual(Object.keys(user).sort(), ["email", "id", "name"]);
  assert.equal(user.email, "owner@example.test");
  const storedUser = await User.findById(user.id).select("+passwordHash");
  assert.notEqual(storedUser.passwordHash, password);
  assert.equal(await bcrypt.compare(password, storedUser.passwordHash), true);

  const duplicate = await request("/auth/register", {
    method: "POST",
    body: { ...first, email: user.email },
  });
  assert.equal(duplicate.status, 409);
  const oversized = await request("/auth/register", {
    method: "POST",
    body: { ...first, email: "long@example.test", password: "é".repeat(37) },
  });
  assert.equal(oversized.status, 400);

  const denied = await request("/auth/login", {
    method: "POST",
    body: { email: user.email, password: "wrong-password" },
  });
  assert.equal(denied.status, 401);
  const login = await request("/auth/login", {
    method: "POST",
    body: { email: first.email, password },
  });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.id, user.id);

  assert.equal((await request("/auth/me", { cookie: firstCookie })).status, 200);
  assert.equal((await request("/auth/me", { cookie: `${firstCookie}tampered` })).status, 401);
  assert.equal((await request("/servers")).status, 401);
  assert.equal((await request("/servers", {
    method: "POST",
    cookie: firstCookie,
    origin: "https://other.example.test",
    body: { name: "Blocked", hostname: "blocked-host" },
  })).status, 403);

  const creation = await request("/servers", {
    method: "POST",
    cookie: firstCookie,
    body: { name: "Worker", hostname: "worker.example.test", owner: "ignored" },
  });
  assert.equal(creation.status, 201);
  const { server, agentToken } = await creation.json();
  assert.equal(server.status, "pending");
  assert.match(agentToken, /^[\w-]{43}$/);
  const storedServer = await Server.findById(server.id).select("+agentTokenHash");
  assert.equal(storedServer.owner.toString(), user.id);
  assert.equal(storedServer.agentTokenHash, createHash("sha256").update(agentToken).digest("hex"));
  assert.equal((await Server.findById(server.id)).agentTokenHash, undefined);

  const ownerList = await request("/servers", { cookie: firstCookie });
  assert.deepEqual(await ownerList.json(), { servers: [server] });
  const serverPath = `/servers/${server.id}`;
  const details = await request(serverPath, { cookie: firstCookie });
  assert.deepEqual(await details.json(), { server });

  const second = await request("/auth/register", {
    method: "POST",
    body: { name: "Second Owner", email: "second@example.test", password },
  });
  assert.equal(second.status, 201);
  const secondCookie = second.headers.get("set-cookie").split(";")[0];
  const secondList = await request("/servers", { cookie: secondCookie });
  assert.deepEqual(await secondList.json(), { servers: [] });
  assert.equal((await request(serverPath, { cookie: secondCookie })).status, 404);
  assert.equal((await request(serverPath, { cookie: secondCookie, method: "DELETE" })).status, 404);
  assert.equal((await request(serverPath, { cookie: firstCookie, method: "DELETE" })).status, 204);
  assert.equal((await request(serverPath, { cookie: firstCookie })).status, 404);

  const logout = await request("/auth/logout", { cookie: firstCookie, method: "POST" });
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get("set-cookie"), /^cloudpulse_session=;/);
});
