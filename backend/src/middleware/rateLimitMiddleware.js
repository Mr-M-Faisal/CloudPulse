import { rateLimit } from "express-rate-limit";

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
