import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { requireUser } from "../middleware/authMiddleware.js";
import { HttpError } from "../middleware/errorMiddleware.js";

export const id = z.string().regex(/^[a-f0-9]{24}$/);
export const periods = { "1h": 1, "6h": 6, "24h": 24, "7d": 168 };
export const range = z.enum(Object.keys(periods)).default("1h");
export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new HttpError(400, "Check " + (result.error.issues[0].path.join(".") || "request fields") + ".");
  return result.data;
}
export function owned(req) {
  return { owner: req.userId, _id: parse(id, req.params.id) };
}
export function required(item) {
  if (!item) throw new HttpError(404, "Resource not found.");
  return item;
}
export function privateApi(secret) {
  const routes = Router();
  routes.use(
    requireUser(secret),
    rateLimit({
      windowMs: 60000,
      limit: 90,
      keyGenerator: (req) => req.userId,
      message: { message: "Too many requests. Wait a minute." },
    }),
  );
  return routes;
}
