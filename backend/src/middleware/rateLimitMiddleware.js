import { rateLimit } from "express-rate-limit";

export function accountLimit(limit) {
  return rateLimit({
    windowMs: 60_000, limit,
    standardHeaders: "draft-8", legacyHeaders: false,
    keyGenerator: (request) => String(request.userId),
    message: { message: "Too many requests. Try again later." },
  });
}

export function authRateLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    validate: { xForwardedForHeader: false },
    message: { message: "Too many sign-in or registration attempts. Try again later." },
  });
}

export function agentMetricRateLimit() {
  return rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (request) => request.agent._id.toLowerCase(),
    message: { message: "Too many metrics for this server. Try again later." },
  });
}
