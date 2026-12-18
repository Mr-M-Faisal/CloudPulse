import { setTimeout as sleep } from "node:timers/promises";

export function classify(error) {
  const status = error?.providerStatus ?? error?.$metadata?.httpStatusCode ?? error?.status;
  const name = error?.name;
  const code = error?.code;
  if (code === 18 || code === "EAUTH" || status === 401 || name === "ExpiredTokenException") return "AUTHENTICATION_FAILED";
  if (status === 408) return "CONNECTION_TIMEOUT";
  if (status === 429 || ["ThrottlingException", "Throttling", "TooManyRequestsException"].includes(name) || error?.rateLimited) return "PROVIDER_RATE_LIMITED";
  if (status === 403 || ["AccessDeniedException", "AccessDenied"].includes(name)) return "AUTHORIZATION_FAILED";
  if (code === 11000 || status === 409) return "DATA_INTEGRITY_CONFLICT";
  if (name === "MongoParseError" || name === "ZodError") return "INVALID_CONFIGURATION";
  if (name === "ValidationError" || (status >= 400 && status < 500)) return "DATA_VALIDATION_FAILED";
  if (code === 50 || name === "MongoNetworkTimeoutError") return "DATABASE_OPERATION_TIMEOUT";
  if (name === "MongoWaitQueueTimeoutError" || code === "EMFILE") return "RESOURCE_EXHAUSTION";
  if (["MongoNetworkError", "MongoServerSelectionError", "MongooseServerSelectionError",
    "MongoNotConnectedError", "MongoTopologyClosedError"].includes(name)) return "DATABASE_UNAVAILABLE";
  if (name === "TimeoutError" || code === "ETIMEDOUT") return "CONNECTION_TIMEOUT";
  if (["ECONNRESET", "ECONNREFUSED", "EAI_AGAIN"].includes(code)) return "NETWORK_ERROR";
  if (status >= 500) return "EXTERNAL_API_UNAVAILABLE";
  return "UNEXPECTED_INTERNAL_ERROR";
}

export function retryAfter(value, now = Date.now()) {
  if (!value) return 0;
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}

// Only for idempotent operations with driver timeouts or cooperative abort support.
// Never race an unfinished write against a replacement attempt.
export async function retry(operation, {
  attempts = 3, initial = 500, cap = 4000, deadline = 20000, timeout = 5500,
  signal, onFailure = () => {}, wait = sleep,
  eligible = category => ["NETWORK_ERROR", "CONNECTION_TIMEOUT", "DATABASE_UNAVAILABLE"].includes(category),
} = {}) {
  const end = Date.now() + deadline;
  for (let n = 1; ; n++) {
    signal?.throwIfAborted();
    const remaining = end - Date.now();
    if (remaining <= 0) throw new DOMException("Deadline reached", "TimeoutError");
    const timer = AbortSignal.timeout(Math.min(timeout, remaining));
    const current = signal ? AbortSignal.any([signal, timer]) : timer;
    try {
      return await operation(current);
    } catch (error) {
      signal?.throwIfAborted();
      const category = classify(error);
      const delay = Math.max(error.retryMs || 0, Math.ceil(Math.min(cap, initial * 2 ** (n - 1)) * (0.6 + Math.random() * 0.4)));
      const again = n < attempts && eligible(category) && Date.now() + delay < end;
      onFailure(category, again, delay);
      if (!again) throw error;
      await wait(delay, undefined, { signal });
    }
  }
}

// Fields live on the existing account or project. An exclusive sync lease admits
// one half-open probe. No global breaker can disable another owner's resources.
export function providerFailure(resource, error, interval, now = Date.now()) {
  const category = classify(error);
  const failures = Math.min((resource.failures || 0) + 1, 5);
  const blocked = ["AUTHENTICATION_FAILED", "AUTHORIZATION_FAILED", "INVALID_CONFIGURATION"].includes(category)
    || failures >= 5;
  const floor = error.retryMs ?? retryAfter(error.$response?.headers?.["retry-after"]);
  const wait = Math.max(floor, interval * (2 ** (failures - 1)) * (1 + Math.random() * 0.1));
  return { failures, blocked, category, next: new Date(Math.min(8640000000000000, now + wait)),
    retryUntil: new Date(Math.min(8640000000000000, now + floor)) };
}

export function circuit(resource, now = Date.now()) {
  if (resource.blocked || +resource.retryUntil > now) return "OPEN";
  if (!resource.failures) return "CLOSED";
  return +resource.next > now ? "OPEN" : "HALF-OPEN";
}
