import { once } from "node:events";
import { createServer } from "node:http";
import { createApp } from "./src/app.js";
import { connectDatabase, disconnectDatabase } from "./src/config/db.js";
import { loadEnv } from "./src/config/env.js";
import { startJobs } from "./src/jobs/startJobs.js";
import { AlertRule } from "./src/models/AlertRule.js";
import { HealthCheck } from "./src/models/HealthCheck.js";
import { Incident } from "./src/models/Incident.js";
import { Metric } from "./src/models/Metric.js";
import { Monitor } from "./src/models/Monitor.js";
import { Enrollment } from "./src/models/Enrollment.js";
import { Server } from "./src/models/Server.js";
import { User } from "./src/models/User.js";
import { createCloudWatchService } from "./src/services/awsService.js";
import { emitMetric, emitServerStatus } from "./src/sockets/metricSocket.js";
import { createSocketServer } from "./src/sockets/socketServer.js";

async function start() {
  const env = loadEnv(process.argv.includes("--beanstalk")
    ? { ...process.env, CLOUDPULSE_BEANSTALK: "true" }
    : process.env);
  const cloudWatch = createCloudWatchService(env);
  const app = createApp({
    publicApiUrl: env.PUBLIC_API_URL,
    enrollmentTtl: env.AGENT_ENROLLMENT_TTL_SECONDS,
    frontendUrl: env.FRONTEND_URL,
    jwtSecret: env.JWT_SECRET,
    secureCookies: env.NODE_ENV === "production",
    trustSingleProxy: env.TRUST_SINGLE_PROXY,
    beanstalk: env.CLOUDPULSE_BEANSTALK,
    metricRetentionDays: env.METRIC_RETENTION_DAYS,
    cloudWatch,
    onMetricStored: (ownerId, reading) => emitMetric(io, ownerId, reading),
  });

  try {
    await connectDatabase(env.MONGODB_URI);
    await Promise.all([User, Enrollment, Server, Metric, Monitor, HealthCheck, AlertRule, Incident].map((model) => model.init()));
  } catch (error) {
    await disconnectDatabase();
    throw new Error(`MongoDB initialization failed (${error.name}). Check MONGODB_URI and database availability.`);
  }

  const server = createServer(app);
  const io = createSocketServer(server, { frontendUrl: env.FRONTEND_URL, jwtSecret: env.JWT_SECRET });
  try {
    server.listen(env.PORT, env.CLOUDPULSE_BEANSTALK ? "127.0.0.1" : undefined);
    await once(server, "listening");
  } catch (error) {
    await disconnectDatabase();
    throw error;
  }

  const stopJobs = startJobs(env, (updated) => emitServerStatus(io, updated));
  console.log(`CloudPulse API listening on port ${env.PORT}.`);

  async function shutdown() {
    await Promise.all([stopJobs(), io.close()]);
    cloudWatch?.close();
    await disconnectDatabase();
  }

  function handleShutdown() {
    process.off("SIGINT", handleShutdown);
    process.off("SIGTERM", handleShutdown);
    shutdown().catch(() => {
      console.error("CloudPulse API failed to shut down cleanly.");
      process.exitCode = 1;
    });
  }

  process.once("SIGINT", handleShutdown);
  process.once("SIGTERM", handleShutdown);
}

start().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
