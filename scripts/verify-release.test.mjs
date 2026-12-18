import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verify } from "./verify-release.mjs";

test("only reads public resources, tolerates a cold start and rejects bad forwarding and package bytes", async () => {
  let calls = 0;
  const read = async (url, options) => {
    assert.equal(options.method, "GET");
    if (!calls++) return new Response("", { status: 503 });
    if (url.endsWith("/")) return new Response("CloudPulse", { headers: { "content-type": "text/html" } });
    if (url.endsWith("/health")) return Response.json({ status: "ok", database: "connected" });
    return new Response(readFileSync(new URL("../backend/src/release/" + url.split("/").pop(), import.meta.url)));
  };
  await verify(read, async () => {});
  assert.equal(calls, 6);
  for (const [suffix, expected] of [[".app/api/v1/health", /forwarding/], ["agent.zip", /package/]]) {
    await assert.rejects(verify((url, opts) => url.endsWith(suffix) ? new Response("bad") : read(url, opts)), expected);
  }
});
