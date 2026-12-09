import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/),
  FRONTEND_URL: z.url({ protocol: /^https?$/ }).default("http://localhost:3000"),
  JWT_SECRET: z.string().refine((value) => Buffer.byteLength(value, "utf8") >= 32),
  METRIC_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
});

export function loadEnv(source = process.env) {
  const result = schema.safeParse(source);

  if (!result.success) {
    const fields = result.error.issues.map(({ path }) => path.join("."));
    throw new Error(`Invalid environment configuration: ${fields.join(", ")}.`);
  }

  return result.data;
}
