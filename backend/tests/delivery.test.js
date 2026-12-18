import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { validSignature, seal, unseal, status, normalize, remote } from "../src/services/delivery.js";
import { compare } from "../src/services/correlation.js";
test("credential context, signature bytes and tampering", () => {
  process.env.INTEGRATIONS_KEY_1 = randomBytes(32).toString("hex");
  const box = seal("private", "a");
  assert.notEqual(box, seal("private", "a"));
  assert.throws(() => unseal(box, "b"));
  assert.equal(unseal(box, "a"), "private");
  const sig = "sha256=" + createHmac("sha256", "s").update("bytes").digest("hex");
  assert.equal(validSignature("bytes", "s", sig), true);
  assert.equal(validSignature("bytes ", "s", sig), false);
  assert.equal(validSignature("bytes", "s"), false);
});
test("provider status and correlation are independent of build success", async () => {
  for (const [raw, expected] of Object.entries({
    IN_PROGRESS: "running",
    live: "successful",
    cancelled: "cancelled",
    update_failed: "failed",
    weird: "unknown",
  }))
    assert.equal(status(raw), expected);
  const p = { provider: "github", remote: "1", name: "org/demo" };
  const row = normalize(p, {
    id: 1,
    created_at: "2026-01-01",
    updated_at: "2026-01-02",
    conclusion: "success",
  });
  assert.equal(row.kind, "build");
  assert.equal(row.duration, 86400);
  assert.equal(compare([], 5, "cpu").change, null);
  assert.equal(
    compare(
      [1, 2, 3, 6, 7, 8].map((time) => ({ time, cpu: time < 5 ? 1 : 2 })),
      5,
      "cpu",
    ).change,
    100,
  );
  assert.deepEqual(
    await remote(p, p, false, async (provider, path) => {
      assert.match(path, /actions\/runs/);
      return { workflow_runs: [1] };
    }),
    [1],
  );
  await assert.rejects(
    remote(p, p, false, async () => {
      throw new Error("offline");
    }),
  );
  await assert.rejects(
    remote(p, p, false, async () => ({ workflow_runs: [{ repository: { id: 2 } }] })),
    /identity/,
  );
});
test("provider discovery, deployment and AWS run formats, denied requests", async (t) => {
  for (const provider of ["render", "vercel"]) {
    const p = { provider, remote: "app", name: "app", team: "team" };
    const row = { id: "deploy", createdAt: 1000, finishedAt: 2000, status: "live", state: "READY" };
    const mock = async (_, path) =>
      provider === "render"
        ? path.includes("deploys")
          ? [{ deploy: row }]
          : [{ service: p }]
        : path.includes("deployments")
          ? { deployments: [row] }
          : { projects: [p] };
    assert.equal((await remote(p, null, false, mock))[0].name, "app");
    const value = normalize(p, (await remote(p, p, false, mock))[0]);
    assert.equal(value.kind, "deployment");
    assert.equal(value.duration, 1);
    assert.equal(value.status, "successful");
  }
  assert.equal(
    normalize(
      { provider: "codepipeline", remote: "p" },
      { pipelineExecutionId: "1", startTime: 1000, status: "InProgress" },
    ).status,
    "running",
  );
  assert.equal(
    normalize({ provider: "codebuild", remote: "p" }, { id: "1", startTime: 1000, buildStatus: "FAILED" })
      .status,
    "failed",
  );
  for (const code of [401, 403, 429, 503]) {
    const mock = t.mock.method(global, "fetch", async () => new Response("", { status: code }));
    await assert.rejects(remote({ provider: "github" }), /Provider/);
    mock.mock.restore();
  }
});
