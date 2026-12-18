import { observe } from "../operations/runtime.js";
import { randomUUID } from "node:crypto";

export function requestContext() {
  let nextWarning = 0;
  return (request, response, next) => {
    const id = randomUUID();
    const start = performance.now();
    response.set({
      "X-Request-ID": id,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "Cache-Control": "private, no-store",
    });
    const area = /^\/api\/v1\/(auth|servers|metrics|monitors|agent|webhooks|health)(?:\/|$)/.exec(request.path)?.[1];
    response.once("finish", () => {
      const status = response.statusCode;
      observe(status, performance.now() - start, area === "metrics" && status === 201);
      const failure = status >= 500;
      if (!failure && (![401, 403, 429].includes(status) || Date.now() < nextWarning)) return;
      if (!failure) nextWarning = Date.now() + 1000;
      // No raw URL, headers, exception details or request data.
      const log = failure ? console.error : console.warn;
      log(JSON.stringify({
        time: new Date().toISOString(), level: failure ? "error" : "warn",
        event: "request_failed", id, status, area: area ?? "other",
        durationMs: Math.round(performance.now() - start),
      }));
    });
    if (request.app.locals.draining) {
      return response.set("Retry-After", "5").status(503).json({ message: "Service restarting." });
    }
    if (request.app.locals.persistenceReady && !request.app.locals.persistenceReady() &&
        request.path.startsWith("/api/v1/") && area !== "health" && request.method !== "OPTIONS") {
      return response.set("Retry-After", "5").status(503).json({ message: "Database temporarily unavailable." });
    }
    next();
  };
}
