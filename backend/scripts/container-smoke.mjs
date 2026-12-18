import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { io } from "socket.io-client";

const base = new URL(process.env.CLOUDPULSE_SMOKE_URL ?? "http://localhost:8080").origin;
const socketOrigin = new URL(process.env.CLOUDPULSE_SMOKE_SOCKET_URL ?? base).origin;
const api = `${base}/api/v1`;

async function request(path, { body, cookie, token, method = body ? "POST" : "GET" } = {}) {
  return fetch(`${api}${path}`, {
    method,
    headers: {
      ...(path !== "/agent/enroll" && { Origin: base }),
      ...(body && { "Content-Type": "application/json" }),
      ...(cookie && { Cookie: cookie }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
}

const homepage = await fetch(base, { signal: AbortSignal.timeout(10_000) });
assert.equal(homepage.status, 200);
assert.match(await homepage.text(), /Infrastructure monitoring/);
assert.deepEqual(await (await request("/health")).json(), { status: "ok", database: "connected" });

const account = await request("/auth/register", {
  body: {
    name: "Container smoke test",
    email: `smoke-${randomUUID()}@example.test`,
    password: randomBytes(24).toString("hex"),
  },
});
assert.equal(account.status, 201);
const cookie = account.headers.get("set-cookie").split(";")[0];
const registration = await request("/servers", {
  cookie, body: { name: "Container smoke server", hostname: "smoke.example.test" },
});
assert.equal(registration.status, 201);
const { server } = await registration.json();
const issued = await request(`/servers/${server.id}/enrollment`, { cookie, body: {} });
assert.equal(issued.status, 201);
const code = (await issued.json()).command.match(/ ([\w-]{43}) \|/)[1];
const exchange = await request("/agent/enroll", { token: code, body: { serverId: server.id } });
assert.equal(exchange.status, 201);
const { agentToken } = await exchange.json();

const ticketResponse = await request("/auth/socket-ticket", { cookie, method: "POST" });
assert.equal(ticketResponse.status, 200);
const { ticket } = await ticketResponse.json();
const socket = io(socketOrigin, {
  autoConnect: false, auth: { ticket }, transports: ["websocket"],
  reconnection: false, extraHeaders: { Origin: base },
});

try {
  const connected = once(socket, "connect", { signal: AbortSignal.timeout(8000) });
  socket.connect();
  await connected;

  const live = once(socket, "metric:updated", { signal: AbortSignal.timeout(8000) });
  const delivery = await request("/metrics", {
    token: agentToken,
    body: {
      serverId: server.id, timestamp: new Date().toISOString(),
      cpuUsage: 37, memoryUsage: 46, diskUsage: 22,
      networkBytesSent: 1200, networkBytesReceived: 2100, uptimeSeconds: 60,
    },
  });
  assert.equal(delivery.status, 201);
  const [reading] = await live;
  assert.equal(reading.serverId, server.id);
  assert.equal(reading.cpuUsage, 37);

  const history = await request(`/servers/${server.id}/metrics/chart`, { cookie });
  assert.equal(history.status, 200);
  assert.equal((await history.json()).latest.cpuUsage, 37);

  const dashboard = await fetch(`${base}/dashboard`, {
    headers: { Cookie: cookie }, redirect: "manual", signal: AbortSignal.timeout(10_000),
  });
  assert.equal(dashboard.status, 200);
  const html = await dashboard.text();
  assert.match(html, /<h1\b[^>]*>Overview<\/h1>/);
  assert.match(html, /Container smoke server/);
  console.log("Verified registration, session, dashboard, telemetry history, and live WebSocket.");
} finally {
  socket.disconnect();
  await request(`/servers/${server.id}`, { cookie, method: "DELETE" });
}
