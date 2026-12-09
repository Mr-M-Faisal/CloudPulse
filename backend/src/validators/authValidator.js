import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

const password = z.string().min(1).refine((value) => Buffer.byteLength(value, "utf8") <= 72, {
  message: "Password must be at most 72 UTF-8 bytes.",
});

export const loginSchema = z.object({ email, password });

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email,
  password: password.refine((value) => value.length >= 12, {
    message: "Use a password with at least 12 characters.",
  }),
});
