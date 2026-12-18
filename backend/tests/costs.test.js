import test from "node:test";
import assert from "node:assert/strict";
import { billing, assume } from "../src/services/costs.js";
import { roleSchema } from "../src/routes/costs.js";
const now = new Date("2026-01-10T12:00Z");
const period = (Start, Amount, Unit = "USD") => ({
  TimePeriod: { Start },
  Estimated: true,
  Groups: [{ Keys: ["Compute"], Metrics: { UnblendedCost: { Amount, Unit } } }],
});
test("billing pagination, year boundary, forecast and recommendations", async () => {
  const results = [
    { ResultsByTime: [period("2025-12-02", "20")], NextPageToken: "next" },
    { ResultsByTime: [period("2026-01-01", "40")] },
    { ResultsByTime: [] },
    { Total: { Unit: "USD", Amount: "12" } },
  ];
  const data = await billing(
    {
      send(command) {
        assert.equal(command.input.TimePeriod.End, results.length === 1 ? "2026-02-01" : "2026-01-10");
        return results.shift();
      },
    },
    now,
  );
  assert.equal(data.current, 40);
  assert.equal(data.prior, 20);
  assert.equal(data.forecast, 52);
  assert.ok(data.rows[0].estimated);
  assert.equal(data.advice.length, 1);
  assert.equal((await billing({ send: async () => ({}) }, now)).current, null);
  await assert.rejects(
    billing(
      {
        send: async () => ({ ResultsByTime: [period("2026-01-01", "2"), period("2026-01-01", "3", "EUR")] }),
      },
      now,
    ),
    /mixed/,
  );
  await assert.rejects(billing({ send: async () => ({ NextPageToken: "more" }) }, now), /ten-page/);
});
test("role and account binding and disabled configuration", async () => {
  delete process.env.CLOUDPULSE_AWS_PRINCIPAL;
  await assert.rejects(assume({}), /disabled/);
  const account = {
    role: "arn:aws:iam::123456789012:role/reader",
    account: "123456789012",
    inventory: false,
    region: "eu-north-1",
  };
  assert.ok(roleSchema.safeParse(account).success);
  assert.ok(!roleSchema.safeParse({ ...account, account: "012345678912" }).success);
  process.env.CLOUDPULSE_AWS_PRINCIPAL = account.role;
  const client = () => ({
    destroy() {},
    send: async () => ({ Credentials: { Expiration: new Date(Date.now() + 900000) }, Account: "wrong" }),
  });
  account.external = "tenant";
  await assert.rejects(assume(account, client), /confirm/);
  const factory = () => ({
    destroy() {},
    async send(cmd) {
      if (!cmd.input.RoleArn) return { Account: account.account };
      if (cmd.input.ExternalId !== "tenant") throw Object.assign(new Error(), { name: "AccessDenied" });
      return {
        Credentials: {
          AccessKeyId: "a",
          SecretAccessKey: "b",
          SessionToken: "temp",
          Expiration: new Date(Date.now() + 900000),
        },
      };
    },
  });
  assert.equal((await assume(account, factory)).credentials.sessionToken, "temp");
  await assert.rejects(assume({ ...account, external: "wrong" }, factory), /confirm/);
  await assert.rejects(assume({ ...account, account: "111111111111" }, factory), /confirm/);
});
