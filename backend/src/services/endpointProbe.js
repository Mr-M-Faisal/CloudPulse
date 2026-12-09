import { lookup as dnsLookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

const globalIPv6 = ipaddr.parseCIDR("2000::/3");
const requestTimeout = 8000;

class ProbeError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function hostOf(url) {
  return url.hostname.replace(/^\[|\]$/g, "");
}

export function isPublicAddress(value) {
  if (!isIP(value)) return false;
  const address = ipaddr.process(value);
  return address.range() === "unicast" && (
    address.kind() === "ipv4" || address.match(globalIPv6)
  );
}

export function parseMonitorUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ProbeError("invalid_url");
  }

  const hostname = hostOf(url);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.hash) {
    throw new ProbeError("invalid_url");
  }
  if ((isIP(hostname) && !isPublicAddress(hostname)) ||
      /(^|\.)(localhost|local|internal)\.?$/i.test(hostname) || url.port === "0") {
    throw new ProbeError("blocked_address");
  }

  return url;
}

function resolveAddresses(hostname, lookup, signal) {
  const family = isIP(hostname);
  if (family) return [{ address: hostname, family }];

  return new Promise((resolve, reject) => {
    function onAbort() {
      reject(signal.reason);
    }
    signal.throwIfAborted();
    signal.addEventListener("abort", onAbort, { once: true });
    Promise.resolve().then(() => lookup(hostname, { all: true })).then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

function getStatus(url, address, signal) {
  const get = url.protocol === "https:" ? https.get : http.get;
  return new Promise((resolve, reject) => {
    const request = get(url, {
      agent: false,
      signal,
      maxHeaderSize: 8192,
      headers: { "User-Agent": "CloudPulse-Monitor/1.0", Accept: "*/*" },
      lookup(_hostname, options, callback) {
        if (options.all) callback(null, [address]);
        else callback(null, address.address, address.family);
      },
    }, (response) => {
      resolve(response.statusCode);
      response.destroy();
    });
    request.on("error", reject);
  });
}

export async function probeEndpoint(monitor, { lookup = dnsLookup, request = getStatus } = {}) {
  const signal = AbortSignal.timeout(requestTimeout);
  const started = performance.now();

  try {
    const url = parseMonitorUrl(monitor.url);
    const addresses = await resolveAddresses(hostOf(url), lookup, signal);
    if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
      throw new ProbeError("blocked_address");
    }

    const address = addresses.find(({ family }) => family === 4) ?? addresses[0];
    const statusCode = await request(url, address, signal);
    const ok = monitor.expectedStatus == null
      ? statusCode >= 200 && statusCode < 300
      : statusCode === monitor.expectedStatus;
    return { ok, statusCode, latencyMs: Math.round(performance.now() - started), error: ok ? null : "unexpected_status" };
  } catch (error) {
    const reason = signal.aborted ? "timeout" : error instanceof ProbeError ? error.code : "unreachable";
    return { ok: false, statusCode: null, latencyMs: Math.round(performance.now() - started), error: reason };
  }
}
