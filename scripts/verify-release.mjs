import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { retry } from "../backend/src/operations/policy.js";

const manifest = JSON.parse(readFileSync(new URL("../backend/src/release/manifest.json", import.meta.url)));
const site = "https://cloud-pulse-beta.vercel.app";
const backend = "https://cloudpulse-ewey.onrender.com";

export async function verify(read = fetch, wait) {
  for (const [name, url, hash] of [
    ["backend", backend + "/api/v1/health"],
    ["frontend", site + "/"],
    ["forwarding", site + "/api/v1/health"],
    ["installer", backend + "/agent/releases/" + manifest.version + "/install.sh", manifest.scriptHash],
    ["package", backend + "/agent/releases/" + manifest.version + "/agent.zip", manifest.packageHash],
  ]) {
    try {
      await retry(async signal => {
        let response;
        try { response = await read(url, { method: "GET", redirect: "error", signal }); }
        catch { throw Object.assign(new Error(), { code: "ECONNRESET" }); }
        if (!response.ok) {
          await response.body?.cancel();
          throw Object.assign(new Error(), { status: response.status });
        }
        const chunks = [];
        let bytes = 0;
        for await (const chunk of response.body) {
          bytes += chunk.length;
          if (bytes > 2000000) throw Error();
          chunks.push(chunk);
        }
        const body = Buffer.concat(chunks);
        if (hash) {
          if (createHash("sha256").update(body).digest("hex") !== hash) throw Error();
        } else if (name === "frontend") {
          if (!/CloudPulse/i.test(body.toString()) || !response.headers.get("content-type")?.includes("text/html")) throw Error();
        } else {
          const data = JSON.parse(body);
          if (data.status !== "ok" || data.database !== "connected") throw Error();
        }
      }, { attempts: 4, initial: 4000, cap: 12000, deadline: 90000, timeout: 15000, wait,
        eligible: c => ["NETWORK_ERROR", "CONNECTION_TIMEOUT", "EXTERNAL_API_UNAVAILABLE"].includes(c) });
      console.log(name + " verified");
    } catch {
      throw new Error("Release check failed at " + name + ". Review the deployment and previous healthy release.");
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await verify();
