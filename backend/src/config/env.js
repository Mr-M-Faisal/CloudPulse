import { z } from "zod";

const cloudWatchBindings = z.string().default("{}").transform((value) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}).pipe(z.record(z.string().regex(/^[a-f0-9]{24}$/), z.string().regex(/^i-(?:[a-f0-9]{8}|[a-f0-9]{17})$/)));

const schema = z.object({
  PUBLIC_API_URL: z.string().regex(/^https:\/\/[a-zA-Z0-9.-]+(:[0-9]+)?\/api\/v1$/)
    .refine((url) => URL.canParse(url) && new URL(url).port !== "0").optional(),
  AGENT_ENROLLMENT_TTL_SECONDS: z.coerce.number().int().min(60).max(1800).default(600),
  OPERATIONS_INTERVAL_SECONDS: z.coerce.number().int().min(15).max(900).default(60),
  OPERATIONS_RSS_MB: z.coerce.number().int().min(64).max(65536).default(400),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/),
  FRONTEND_URL: z.url({ protocol: /^https?$/ }).default("http://localhost:3000"),
  TRUST_SINGLE_PROXY: z.stringbool().default(false),
  CLOUDPULSE_BEANSTALK: z.stringbool().default(false),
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

  const env = result.data;
  if ((env.OFFLINE_EMAIL_ENABLED || env.SMTP_USER || env.SMTP_FROM) && !env.SMTP_HOST) {
    throw new Error("Set SMTP_HOST before enabling email.");
  }
  if (env.NODE_ENV === "production") {
    const origin = new URL(env.FRONTEND_URL);
    if (origin.protocol !== "https:" || origin.origin !== env.FRONTEND_URL || origin.hostname === "localhost") {
      throw new Error("FRONTEND_URL must be an HTTPS origin without a trailing slash.");
    }
    if (new Set(env.JWT_SECRET).size < 8 || /change[-_ ]?me|replace[-_ ]?with/i.test(env.JWT_SECRET)) {
      throw new Error("Generate a random JWT_SECRET before deployment.");
    }
  }
  if (env.CLOUDPULSE_BEANSTALK) {
    if (env.NODE_ENV !== "production" || env.PORT !== 5000 || env.TRUST_SINGLE_PROXY) {
      throw new Error("Beanstalk requires production, PORT=5000 and TRUST_SINGLE_PROXY=false.");
    }
    if (!URL.canParse(env.MONGODB_URI)) throw new Error("Invalid MONGODB_URI.");
    const uri = new URL(env.MONGODB_URI);
    if (uri.protocol !== "mongodb+srv:" || !uri.hostname.endsWith(".mongodb.net") ||
        !/^\/[^/]+$/.test(uri.pathname) || uri.hash ||
        [...uri.searchParams].some(([key, value]) =>
          /^(tls|ssl)$/i.test(key) && value !== "true" ||
          /^(tlsInsecure|tlsAllowInvalidCertificates|tlsAllowInvalidHostnames)$/i.test(key) && value !== "false")) {
      throw new Error("Set MONGODB_URI to the Atlas SRV URI with a database name and verified TLS.");
    }
  }
  return env;
}
