import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { probeEndpoint } from "../src/services/endpointProbe.js";
import { createApp } from "../src/app.js";

test("a slow synthetic endpoint times out and the next check recovers", async () => {
  const monitor = { url: "https://example.test/" };
  const lookup = async () => [{ address: "8.8.8.8", family: 4 }];
  const timeout = await probeEndpoint(monitor, {
    lookup, request: (_, __, signal) => delay(20_000, 200, { signal }),
  });
  assert.equal(timeout.error, "timeout");
  const next = await probeEndpoint(monitor, { lookup, request: async () => 200 });
  assert.equal(next.ok, true);
});

test("request diagnostics exclude untrusted input and draining stops admission", async t => {
  const app = createApp({ frontendUrl: "http://localhost:3000" });
  const api = app.listen(0, "127.0.0.1");
  await once(api, "listening");
  t.after(() => api.close());
  const warn = t.mock.method(console, "warn", () => {});
  const failure = t.mock.method(console, "error", () => {});
  const url = "http://127.0.0.1:" + api.address().port + "/api/v1/";
  const result = await fetch(url + "servers?trace=private-marker", {
    headers: { Cookie: "private-marker", "X-Request-ID": "private-marker" },
  });
  assert.equal(result.status, 401);
  const entry = warn.mock.calls[0].arguments[0];
  assert.ok(!entry.includes("private-marker"));
  assert.equal(JSON.parse(entry).area, "servers");
  assert.equal(JSON.parse(entry).id, result.headers.get("x-request-id"));
  assert.equal((await fetch(url + "health")).status, 503);
  const post = (body, encoding) => fetch(url + "auth/login", {
    method: "POST", body, headers: { "Content-Type": "application/json", "Content-Encoding": encoding },
  });
  assert.equal((await post("x".repeat(17000), "identity")).status, 413);
  assert.equal((await post("{}", "unsupported")).status, 415);
  assert.equal((await post("{", "identity")).status, 400);
  app.locals.draining = true;
  const draining = await fetch(url + "servers");
  assert.equal(draining.status, 503);
  assert.equal(draining.headers.get("retry-after"), "5");
  assert.equal(JSON.parse(failure.mock.calls.at(-1).arguments[0]).status, 503);
});
