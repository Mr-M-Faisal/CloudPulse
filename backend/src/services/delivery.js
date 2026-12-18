import { createCipheriv, createDecipheriv, randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import {
  CodeBuildClient,
  ListProjectsCommand,
  ListBuildsForProjectCommand,
  BatchGetBuildsCommand,
} from "@aws-sdk/client-codebuild";
import {
  CodePipelineClient,
  ListPipelinesCommand,
  ListPipelineExecutionsCommand,
} from "@aws-sdk/client-codepipeline";
import { assume } from "./costs.js";
import { retryAfter } from "../operations/policy.js";
import { HttpError } from "../middleware/errorMiddleware.js";

export const providers = ["github", "vercel", "render", "codebuild", "codepipeline"];
const roots = {
  github: "https://api.github.com",
  vercel: "https://api.vercel.com",
  render: "https://api.render.com",
};
function key(version) {
  const raw = process.env["INTEGRATIONS_KEY_" + version] || "";
  if (!/^[a-f0-9]{64}$/i.test(raw) || raw === process.env.JWT_SECRET || new Set(raw).size < 8)
    throw new HttpError(503, "Integration key unavailable.");
  return Buffer.from(raw, "hex");
}
export function ready() {
  try {
    key(process.env.INTEGRATIONS_KEY_VERSION || "1");
    return true;
  } catch {
    return false;
  }
}
export function seal(value, context) {
  const version = process.env.INTEGRATIONS_KEY_VERSION || "1";
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(version), iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [version, iv, cipher.getAuthTag(), data]
    .map((x) => (typeof x === "string" ? x : x.toString("base64url")))
    .join(".");
}
export function unseal(box, context) {
  const [version, iv, tag, data] = box.split(".");
  const cipher = createDecipheriv("aes-256-gcm", key(version), Buffer.from(iv, "base64url"));
  cipher.setAAD(Buffer.from(context));
  cipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([cipher.update(Buffer.from(data, "base64url")), cipher.final()]).toString();
}
export function validSignature(bytes, secret, signature = "") {
  if (!/^sha256=[0-9a-f]{64}$/.test(signature)) return false;
  return timingSafeEqual(
    createHmac("sha256", secret).update(bytes).digest(),
    Buffer.from(signature.slice(7), "hex"),
  );
}
const groups = {
  queued: ["queued", "created", "pending", "requested", "waiting", "build_queued", "not_started"],
  running: [
    "running",
    "in_progress",
    "inprogress",
    "building",
    "initializing",
    "build_in_progress",
    "update_in_progress",
    "pre_deploy_in_progress",
    "stopping",
  ],
  successful: ["success", "succeeded", "ready", "live", "deactivated"],
  failed: [
    "failed",
    "failure",
    "error",
    "timed_out",
    "fault",
    "build_failed",
    "update_failed",
    "pre_deploy_failed",
  ],
  cancelled: ["canceled", "cancelled", "stopped", "superseded", "abandoned"],
  skipped: ["skipped", "neutral", "stale"],
};
export const status = (value) =>
  Object.keys(groups).find((k) => groups[k].includes(String(value).toLowerCase())) || "unknown";
const clean = (x) =>
  typeof x === "string"
    ? x
        .replace(/[\x00-\x1f]/g, " ")
        .replace(
          /(?:bearer\s+|gh[pousr]_|github_pat_|AKIA|(?:password|token|secret|key)\s*[:=]\s*)\S+/gi,
          "[redacted]",
        )
        .slice(0, 160)
    : undefined;
const enc = encodeURIComponent;
export function normalize(project, r) {
  const p = project.provider;
  const providerStatus = {
    github: r.conclusion || r.status,
    vercel: r.readyState || r.state,
    render: r.status,
    codebuild: r.buildStatus,
    codepipeline: r.status,
  }[p];
  const state = status(providerStatus);
  const start = new Date(r.run_started_at || r.created_at || r.createdAt || r.created || r.startTime);
  const finish = r.finishedAt || r.ready || r.endTime || r.lastUpdateTime || r.updated_at;
  const completed = finish && !["queued", "running", "unknown"].includes(state) ? new Date(finish) : null;
  const external = String(r.pipelineExecutionId || r.id || r.uid || "");
  if (!external || external.length > 512 || !Number.isFinite(+start)) return null;
  const links = {
    github: "https://github.com/" + project.name + "/actions/runs/" + enc(external),
    render: "https://dashboard.render.com/web/" + enc(project.remote),
    vercel: "https://vercel.com/dashboard",
    codepipeline:
      "https://console.aws.amazon.com/codesuite/codepipeline/pipelines/" + enc(project.remote) + "/view",
    codebuild:
      "https://console.aws.amazon.com/codesuite/codebuild/projects/" + enc(project.remote) + "/history",
  };
  return {
    external: external + ":" + String(r.run_attempt || 1),
    kind: ["github", "codebuild"].includes(p) ? "build" : p === "codepipeline" ? "pipeline" : "deployment",
    status: state,
    raw: clean(providerStatus),
    start,
    end: completed && +completed >= +start ? completed : null,
    url: links[p],
    duration: completed && +completed >= +start ? Math.round((completed - start) / 1000) : null,
    branch: clean(r.head_branch || r.meta?.githubCommitRef || r.meta?.gitlabCommitRef || r.sourceVersion),
    sha: clean(
      r.head_sha ||
        r.commit?.id ||
        r.meta?.githubCommitSha ||
        r.resolvedSourceVersion ||
        r.sourceRevisions?.[0]?.revisionId,
    ),
    message: clean(r.head_commit?.message || r.commit?.message || r.meta?.githubCommitMessage),
    environment: clean(r.target || project.environment),
    trigger: clean(r.event || r.trigger?.triggerType || r.trigger || r.initiator),
    updated: new Date(r.updated_at || r.updatedAt || r.lastUpdateTime || completed || start),
  };
}

async function request(provider, path, token) {
  const url = new URL(path, roots[provider]);
  if (url.origin !== roots[provider]) throw new Error();
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    await response.body?.cancel?.();
    const error = new HttpError(
      502,
      [403, 429].includes(response.status)
        ? "Provider denied access or limited requests. Check scopes and retry later."
        : "Provider unavailable. Check access and token expiry.",
    );
    error.providerStatus = response.status;
    error.retryMs = retryAfter(response.headers?.get?.("retry-after"));
    error.rateLimited = response.status === 403 && (error.retryMs > 0 || response.headers?.get?.("x-ratelimit-remaining") === "0");
    throw error;
  }
  let length = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    length += chunk.length;
    if (length > 5000000) throw new HttpError(502, "Provider result too large.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

// Discovery and reconciliation use the same user-scoped credentials.
export async function remote(
  { provider: p, token, account, team },
  project,
  workflows = false,
  read = request,
) {
  const get = (path) => read(p, path, token);
  if (p === "github") {
    if (!project)
      return (await get("/user/repos?per_page=100&sort=pushed")).map((r) => ({
        id: String(r.id),
        name: r.full_name,
        branch: r.default_branch,
      }));
    const path = "/repos/" + project.name.split("/").map(enc).join("/") + "/actions";
    if (workflows)
      return (await get(path + "/workflows?per_page=100")).workflows.map((w) => ({
        id: String(w.id),
        name: w.name,
      }));
    const url =
      path +
      (project.workflow ? "/workflows/" + project.workflow : "") +
      "/runs?per_page=30" +
      (project.branch ? "&branch=" + enc(project.branch) : "");
    const runs = (await get(url)).workflow_runs;
    if (runs.some((r) => r.repository && String(r.repository.id) !== project.remote))
      throw new HttpError(403, "Repository identity changed.");
    return runs;
  }
  if (p === "render") {
    if (!project)
      return (await get("/v1/services?limit=100")).map(({ service: r }) => ({ id: r.id, name: r.name }));
    return (await get("/v1/services/" + enc(project.remote) + "/deploys?limit=30")).map((r) => r.deploy);
  }
  if (p === "vercel") {
    const query = team ? "&teamId=" + enc(team) : "";
    if (!project)
      return (await get("/v9/projects?limit=100" + query)).projects.map((r) => ({ id: r.id, name: r.name }));
    return (await get("/v6/deployments?limit=30&projectId=" + enc(project.remote) + query)).deployments;
  }
  const options = await assume(account);
  const client = p === "codebuild" ? new CodeBuildClient(options) : new CodePipelineClient(options);
  const signal = { abortSignal: AbortSignal.timeout(16000) };
  try {
    if (p === "codepipeline") {
      if (!project)
        return (await client.send(new ListPipelinesCommand({ maxResults: 100 }), signal)).pipelines.map(
          (r) => ({ id: r.name, name: r.name }),
        );
      return (
        (
          await client.send(
            new ListPipelineExecutionsCommand({ pipelineName: project.remote, maxResults: 30 }),
            signal,
          )
        ).pipelineExecutionSummaries || []
      );
    }
    if (!project)
      return (await client.send(new ListProjectsCommand({}), signal)).projects.map((name) => ({
        id: name,
        name,
      }));
    const ids = (
      await client.send(new ListBuildsForProjectCommand({ projectName: project.remote }), signal)
    ).ids?.slice(0, 30);
    return ids?.length ? (await client.send(new BatchGetBuildsCommand({ ids }), signal)).builds : [];
  } finally {
    client.destroy();
  }
}
