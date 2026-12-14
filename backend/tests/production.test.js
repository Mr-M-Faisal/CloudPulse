import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes } from "node:crypto";
import { loadEnv } from "../src/config/env.js";
import { createApp } from "../src/app.js";

const settings = {
  NODE_ENV: "production",
  CLOUDPULSE_BEANSTALK: "true",
  JWT_SECRET: randomBytes(48).toString("hex"),
  FRONTEND_URL: "https://dashboard.example.com",
  MONGODB_URI: "mongodb+srv://cluster.example.mongodb.net/cloudpulse",
};

test("Beanstalk requires matching proxy, cookie, Atlas and mail settings", () => {
  assert.equal(loadEnv(settings).PORT, 5000);
  for (const change of [
    { NODE_ENV: "development" }, { PORT: "3000" }, { TRUST_SINGLE_PROXY: "true" },
    { JWT_SECRET: "x".repeat(48) }, { FRONTEND_URL: "http://localhost:3000" },
    { OFFLINE_EMAIL_ENABLED: "true" }, { MONGODB_URI: "mongodb://localhost/test" },
    { MONGODB_URI: settings.MONGODB_URI + "?tls=false" },
    { MONGODB_URI: settings.MONGODB_URI + "?tlsAllowInvalidCertificates=true" },
  ]) assert.throws(() => loadEnv({ ...settings, ...change }));
});

test("Beanstalk trusts only the two upstream hops", () => {
  const app = createApp({ frontendUrl: settings.FRONTEND_URL, jwtSecret: settings.JWT_SECRET, beanstalk: true });
  const trust = app.get("trust proxy fn");
  assert.equal(trust("127.0.0.1", 0), true);
  assert.equal(trust("10.0.0.4", 1), true);
  assert.equal(trust("192.0.2.1", 2), false);
});
