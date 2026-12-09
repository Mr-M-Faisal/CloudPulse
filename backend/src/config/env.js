import { z } from "zod";

const cloudWatchBindings = z.string().default("{}").transform((value) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}).pipe(z.record(z.string().regex(/^[a-f0-9]{24}$/), z.string().regex(/^i-(?:[a-f0-9]{8}|[a-f0-9]{17})$/)));

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/),
  FRONTEND_URL: z.url({ protocol: /^https?$/ }).default("http://localhost:3000"),
  TRUST_SINGLE_PROXY: z.stringbool().default(false),
  JWT_SECRET: z.string().refine((value) => Buffer.byteLength(value, "utf8") >= 32),
  METRIC_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  OFFLINE_AFTER_SECONDS: z.coerce.number().int().min(30).max(86_400).default(120),
  OFFLINE_EMAIL_ENABLED: z.stringbool().default(false),
  SMTP_HOST: z.string().trim().default(""),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_FROM: z.union([z.literal(""), z.email()]).default(""),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  SMTP_SECURE: z.stringbool().optional(),
  AWS_CLOUDWATCH_ENABLED: z.stringbool().default(false),
  AWS_REGION: z.string().trim().default(""),
  AWS_CLOUDWATCH_BINDINGS: cloudWatchBindings,
}).refine(({ SMTP_HOST, SMTP_FROM }) => !SMTP_HOST || Boolean(SMTP_FROM), { path: ["SMTP_FROM"] })
  .refine(({ SMTP_USER, SMTP_PASS }) => Boolean(SMTP_USER) === Boolean(SMTP_PASS), { path: ["SMTP_USER", "SMTP_PASS"] })
  .refine(({ AWS_CLOUDWATCH_ENABLED, AWS_REGION }) => !AWS_CLOUDWATCH_ENABLED || /^[a-z0-9]+(?:-[a-z0-9]+)+-\d+$/.test(AWS_REGION), {
    path: ["AWS_REGION"],
  });

export function loadEnv(source = process.env) {
  const result = schema.safeParse(source);

  if (!result.success) {
    const fields = result.error.issues.map(({ path }) => path.join("."));
    throw new Error(`Invalid environment configuration: ${fields.join(", ")}.`);
  }

  return result.data;
}
