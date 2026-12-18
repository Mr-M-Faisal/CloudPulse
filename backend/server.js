import { startDiagnostics } from "./src/operations/runtime.js";
import { isDatabaseConnected } from "./src/config/db.js";
import mongoose from "mongoose";
import { once } from "node:events";
import { createServer } from "node:http";
import { createApp } from "./src/app.js";
import { connectDatabase, disconnectDatabase } from "./src/config/db.js";
import { loadEnv } from "./src/config/env.js";
import { startJobs } from "./src/jobs/startJobs.js";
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
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  } catch (error) {
    await disconnectDatabase();
    throw new Error(`MongoDB initialization failed (${error.name}). Check MONGODB_URI and database availability.`);
  }

  app.locals.persistenceReady = isDatabaseConnected;
  const server = createServer(app);
  const io = createSocketServer(server, { frontendUrl: env.FRONTEND_URL, jwtSecret: env.JWT_SECRET });
  app.locals.io = io;
  try {
    server.listen(env.PORT, env.CLOUDPULSE_BEANSTALK ? "127.0.0.1" : undefined);
    await once(server, "listening");
  } catch (error) {
    await disconnectDatabase();
    throw error;
  }

  const stopDiagnostics = startDiagnostics(mongoose.connection, io, env);
  const stopJobs = startJobs(env, (updated) => emitServerStatus(io, updated));
  console.log(`CloudPulse API listening on port ${env.PORT}.`);

  let draining = false;
  async function shutdown() {
    stopDiagnostics();
    await Promise.all([stopJobs(), io.close()]);
    cloudWatch?.close();
    await disconnectDatabase();
  }

  function handleShutdown() {
    if (draining) return;
    draining = app.locals.draining = true;
    setTimeout(() => {
      console.error(JSON.stringify({ level: "error", event: "shutdown_timeout" }));
      process.exit(1);
    }, 25_000).unref();
    shutdown().catch(() => {
      console.error("CloudPulse API failed to shut down cleanly.");
      process.exitCode = 1;
    });
  }

  process.on("SIGINT", handleShutdown);
  process.on("SIGTERM", handleShutdown);
}

start().catch(() => {
  console.error(JSON.stringify({ level: "error", event: "startup_failed", hint: "Check configuration, database connectivity and port." }));
  process.exitCode = 1;
});
