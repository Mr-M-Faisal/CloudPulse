import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../src/app.js";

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
  assert.equal(JSON.parse(entry).id, result.headers.get("x-request-id"));
  assert.equal((await fetch(url + "health")).status, 503);
  app.locals.draining = true;
  const draining = await fetch(url + "servers");
  assert.equal(draining.status, 503);
  assert.equal(draining.headers.get("retry-after"), "5");
  assert.equal(JSON.parse(failure.mock.calls.at(-1).arguments[0]).status, 503);
});
