import { test } from "node:test";
import assert from "node:assert/strict";
import { STSClient } from "@aws-sdk/client-sts";
import { EC2Client } from "@aws-sdk/client-ec2";
import { CostExplorerClient } from "@aws-sdk/client-cost-explorer";
import { CodeBuildClient } from "@aws-sdk/client-codebuild";
import { CodePipelineClient } from "@aws-sdk/client-codepipeline";
import { fetchCosts } from "../src/services/costs.js";
import { remote } from "../src/services/delivery.js";

test("temporary sessions authorize regional inventory and two delivery APIs without real AWS requests", async (t) => {
  const account = {
    account: "123456789012",
    role: "arn:aws:iam::123456789012:role/TestReader",
    region: "eu-north-1",
    external: "test",
    inventory: true,
  };
  process.env.CLOUDPULSE_AWS_PRINCIPAL = account.role;
  t.mock.method(STSClient.prototype, "send", async (cmd) => {
    if (!cmd.input.RoleArn) return { Account: account.account };
    if (cmd.input.ExternalId !== account.external) throw Object.assign(new Error(), { name: "AccessDenied" });
    return {
      Credentials: {
        AccessKeyId: "mock",
        SecretAccessKey: "mock",
        SessionToken: "mock",
        Expiration: new Date(Date.now() + 900000),
      },
    };
  });
  let limited = false;
  t.mock.method(CostExplorerClient.prototype, "send", async () => {
    if (limited) throw new Error("throttled");
    return { ResultsByTime: [] };
  });
  t.mock.method(EC2Client.prototype, "send", async (cmd) =>
    cmd.input.Filters
      ? { Volumes: [{ VolumeId: "volume", Size: 8 }], NextToken: "more" }
      : { Addresses: [{ AssociationId: "attached", AllocationId: "skip" }, { AllocationId: "unused" }] },
  );
  t.mock.method(CodePipelineClient.prototype, "send", async (cmd) =>
    cmd.input.pipelineName
      ? { pipelineExecutionSummaries: [{ pipelineExecutionId: "execution" }] }
      : { pipelines: [{ name: "pipeline" }] },
  );
  t.mock.method(CodeBuildClient.prototype, "send", async (cmd) =>
    cmd.input.ids
      ? { builds: [{ id: "build" }] }
      : cmd.input.projectName
        ? { ids: ["build"] }
        : { projects: ["project"] },
  );
  const result = await fetchCosts(account);
  assert.deepEqual(
    result.advice.map((v) => v.resource),
    ["volume", "unused"],
  );
  assert.match(result.note, /limited/);
  for (const [provider, id, run] of [
    ["codebuild", "project", "build"],
    ["codepipeline", "pipeline", "execution"],
  ]) {
    const auth = { account, provider };
    assert.equal((await remote(auth))[0].id, id);
    const [item] = await remote(auth, { remote: id });
    assert.equal(item.id || item.pipelineExecutionId, run);
  }
  limited = true;
  await assert.rejects(fetchCosts(account), /throttled/);
});
