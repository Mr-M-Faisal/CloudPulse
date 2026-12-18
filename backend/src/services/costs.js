import { randomUUID } from "node:crypto";
import { STSClient, AssumeRoleCommand, GetCallerIdentityCommand } from "@aws-sdk/client-sts";
import {
  CostExplorerClient,
  GetCostAndUsageCommand,
  GetCostForecastCommand,
} from "@aws-sdk/client-cost-explorer";
import { EC2Client, DescribeVolumesCommand, DescribeAddressesCommand } from "@aws-sdk/client-ec2";
import { HttpError } from "../middleware/errorMiddleware.js";

const day = (d) => d.toISOString().slice(0, 10);
const options = { maxAttempts: 3, retryMode: "standard", ignoreConfiguredEndpointUrls: true };
export function principal() {
  const arn = process.env.CLOUDPULSE_AWS_PRINCIPAL;
  return /^arn:aws:iam::\d{12}:(user|role)\/[\w+=,.@/-]+$/.test(arn || "") ? arn : null;
}
export async function assume(account, factory = (opts) => new STSClient(opts)) {
  if (!principal()) throw new HttpError(503, "AWS integration is disabled.");
  const source = factory({ ...options, region: "us-east-1" });
  const signal = { abortSignal: AbortSignal.timeout(12000) };
  let session;
  try {
    // A shared source principal must never accept a tenant role with unbound trust.
    const challenge = new AssumeRoleCommand({
      RoleArn: account.role,
      ExternalId: randomUUID(),
      RoleSessionName: "CloudPulseTrustCheck",
      DurationSeconds: 900,
    });
    let denied = false;
    try {
      await source.send(challenge, signal);
    } catch (error) {
      if (error.name !== "AccessDenied") throw error;
      denied = true;
    }
    if (!denied || !account.external) throw new Error();
    const { Credentials: c } = await source.send(
      new AssumeRoleCommand({
        RoleArn: account.role,
        ExternalId: account.external,
        RoleSessionName: "CloudPulseRead",
        DurationSeconds: 900,
      }),
      signal,
    );
    if (
      !c?.AccessKeyId ||
      !c.SecretAccessKey ||
      !c.SessionToken ||
      !(+new Date(c.Expiration) > Date.now() + 60000)
    )
      throw new Error();
    const credentials = {
      accessKeyId: c.AccessKeyId,
      secretAccessKey: c.SecretAccessKey,
      sessionToken: c.SessionToken,
    };
    session = factory({ ...options, credentials, region: "us-east-1" });
    const identity = await session.send(new GetCallerIdentityCommand({}), signal);
    if (identity.Account !== account.account) throw new Error();
    return { ...options, region: account.region, credentials };
  } catch (cause) {
    // Preserve a transient STS response internally without exposing its content.
    if (cause.$metadata?.httpStatusCode >= 500 || cause.$metadata?.httpStatusCode === 429 ||
        ["ThrottlingException", "Throttling", "TimeoutError", "AbortError"].includes(cause.name)) {
      const temporary = new HttpError(503, "AWS is temporarily unavailable. Retry later.");
      temporary.rateLimited = cause.$metadata?.httpStatusCode === 429 || cause.name?.startsWith("Throttling");
      temporary.$response = { headers: { "retry-after": cause.$response?.headers?.["retry-after"] } };
      throw temporary;
    }
    throw new HttpError(
      403,
      "Could not confirm AWS account. Check the source identity, role, account number and external ID.",
    );
  } finally {
    source.destroy();
    session?.destroy();
  }
}

export function costAdvice(rows, month, previous) {
  const result = [];
  for (const service of new Set(rows.map((r) => r.service))) {
    const total = (m) =>
      rows.reduce((n, r) => n + (r.service === service && r.day.startsWith(m) ? r.amount : 0), 0);
    const before = total(previous),
      now = total(month);
    if (before > 0 && now > before * 1.25)
      result.push({
        resource: service,
        period: previous + " → " + month,
        severity: "Warning",
        evidence: before.toFixed(2) + " → " + now.toFixed(2) + " " + rows[0].unit,
        action: "Month to date exceeds last month by over 25%. Review usage and pricing. Billing may change.",
      });
  }
  return result;
}

export async function billing(client, now = new Date()) {
  const monthStart = (n) => day(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + n, 1)));
  const month = monthStart(0).slice(0, 7),
    previous = monthStart(-1).slice(0, 7);
  const end = day(now);
  const signal = { abortSignal: AbortSignal.timeout(35000) };
  const units = new Set();
  let calls = 0;
  async function grouped(key, granularity) {
    const rows = [];
    let token;
    do {
      if (++calls > 10)
        throw new HttpError(503, "Account exceeds the ten-page cost sync limit. Cached data retained.");
      const result = await client.send(
        new GetCostAndUsageCommand({
          TimePeriod: { Start: monthStart(-1), End: end },
          Granularity: granularity,
          Metrics: ["UnblendedCost"],
          GroupBy: [{ Type: "DIMENSION", Key: key }],
          NextPageToken: token,
        }),
        signal,
      );
      for (const period of result.ResultsByTime || [])
        for (const group of period.Groups || []) {
          const metric = group.Metrics?.UnblendedCost;
          if (!metric?.Unit || !Number.isFinite(Number(metric.Amount))) throw new Error();
          units.add(metric.Unit);
          rows.push({
            day: period.TimePeriod.Start,
            service: group.Keys[0] || "Unallocated",
            amount: Number(metric.Amount),
            unit: metric.Unit,
            estimated: !!period.Estimated,
          });
          if (rows.length > 12000) throw new HttpError(503, "Cost history exceeds the cache size limit.");
        }
      token = result.NextPageToken;
    } while (token);
    return rows;
  }
  const rows = await grouped("SERVICE", "DAILY");
  const regions = await grouped("REGION", "MONTHLY");
  if (units.size > 1) throw new HttpError(422, "AWS returned mixed currencies. Totals cannot be combined.");
  const unit = rows[0]?.unit;
  const totals = (m) => {
    const part = rows.filter((r) => r.day.startsWith(m));
    return part.length ? part.reduce((sum, r) => sum + r.amount, 0) : null;
  };
  const current = totals(month),
    prior = totals(previous);
  let forecast = null;
  if (current !== null) {
    try {
      const result = await client.send(
        new GetCostForecastCommand({
          TimePeriod: { Start: end, End: monthStart(1) },
          Metric: "UNBLENDED_COST",
          Granularity: "MONTHLY",
        }),
        signal,
      );
      if (result.Total?.Unit === unit && Number.isFinite(Number(result.Total.Amount)))
        forecast = current + Number(result.Total.Amount);
    } catch {
      /* A forecast is optional for new accounts. */
    }
  }
  return {
    month,
    previous,
    end,
    rows,
    regions,
    unit,
    current,
    prior,
    forecast,
    estimate:
      forecast ??
      (current === null
        ? null
        : (current * (Date.parse(monthStart(1)) - Date.parse(monthStart(0)))) /
          (Date.parse(end) - Date.parse(monthStart(0)))),
    advice: costAdvice(rows, month, previous),
  };
}

export async function fetchCosts(account) {
  const session = await assume(account);
  const client = new CostExplorerClient({ ...session, region: "us-east-1" });
  const ec2 = new EC2Client(session);
  try {
    const data = await billing(client);
    if (account.inventory) {
      const signal = { abortSignal: AbortSignal.timeout(12000) };
      try {
        const { Volumes = [], NextToken } = await ec2.send(
          new DescribeVolumesCommand({
            Filters: [{ Name: "status", Values: ["available"] }],
            MaxResults: 100,
          }),
          signal,
        );
        const { Addresses = [] } = await ec2.send(new DescribeAddressesCommand({}), signal);
        for (const volume of Volumes)
          data.advice.push({
            resource: volume.VolumeId,
            period: data.end,
            severity: "Optimization",
            evidence: "EBS · available, " + volume.Size + " GiB",
            action: "Point-in-time observation. Check retention needs and dependencies before any change.",
          });
        for (const address of Addresses.filter((a) => !a.AssociationId).slice(0, 100))
          data.advice.push({
            resource: address.AllocationId,
            period: data.end,
            severity: "Optimization",
            evidence: "EC2 · unassociated Elastic IP",
            action: "Confirm future routing needs. No saving is assumed.",
          });
        if (NextToken || Addresses.length > 100)
          data.note = "Regional inventory limited to first 100 resources per type.";
      } catch {
        data.note = "Regional inventory unavailable. Check EC2 read permissions.";
      }
    }
    return data;
  } finally {
    client.destroy();
    ec2.destroy();
  }
}
