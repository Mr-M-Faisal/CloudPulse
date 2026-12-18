import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { HttpError } from "../middleware/errorMiddleware.js";

// Trust the reviewed manifest deployed with the API, never a checksum from the download host.
export function loadRelease(directory = "") {
  try {
    const read = name => readFileSync(new URL("../release/" + directory + name, import.meta.url));
    const { version, scriptHash, packageHash } = JSON.parse(read("manifest.json"));
    const script = read("install.sh");
    const archive = read("agent.zip");
    const digest = buffer => createHash("sha256").update(buffer).digest("hex");
    if (!/^\d+\.\d+\.\d+$/.test(version) || digest(script) !== scriptHash || digest(archive) !== packageHash) return null;
    return { version, script, archive, scriptHash, packageHash };
  } catch {
    return null;
  }
}

export const release = loadRelease();
export const previousRelease = loadRelease("1.0.0/");

export async function checkPublished(api) {
  if (!api || !release) throw new HttpError(503, "Agent installation is not configured.");
  const root = new URL("/agent/releases/" + release.version + "/", api);
  try {
    await Promise.all([["install.sh", release.script], ["agent.zip", release.archive]].map(async ([file, expected]) => {
      const response = await fetch(new URL(file, root), { redirect: "error", signal: AbortSignal.timeout(12000) });
      if (!response.ok || Number(response.headers.get("content-length")) > 1048576) {
        await response.body?.cancel();
        throw new Error();
      }
      let offset = 0;
      for await (const chunk of response.body) {
        if (!expected.subarray(offset, offset + chunk.length).equals(chunk)) throw new Error();
        offset += chunk.length;
      }
      if (offset !== expected.length) throw new Error();
    }));
  } catch {
    throw new HttpError(503, "Could not verify the published installer. Try again or ask your administrator to check the public API URL.");
  }
}

export function installation(api, id, token, replace) {
  if (!api || !release) throw new HttpError(503, "Agent installation is unavailable. Ask the administrator to verify the release and public API address.");
  const { version, scriptHash, packageHash } = release;
  const scriptUrl = new URL("/agent/releases/" + version + "/install.sh", api).href;
  // printf is a shell builtin. Only the public invocation appears in sudo's arguments.
  const command = [
    " printf '%s\\n' " + token + " | sudo bash -c 'set -eu",
    "umask 077", "d=$(mktemp -d /tmp/cloudpulse.XXXXXXXX)", 'trap "rm -rf -- $d" EXIT',
    'cd "$d"', 'curl -q -fsS --proto =https --retry 3 --connect-timeout 15 --max-time 100 ' + scriptUrl + ' -o install.sh',
    'echo "' + scriptHash + '  install.sh" | sha256sum -c -',
    "bash install.sh " + [api, id, version, packageHash, replace ? "replace" : "fresh"].join(" ") + "'",
  ].join("; ");
  return { command, scriptUrl };
}
