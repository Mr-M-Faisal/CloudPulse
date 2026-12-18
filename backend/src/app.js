import { agentRoutes, releaseRoutes } from "./routes/enrollmentRoutes.js";
import { dockerRoutes } from "./routes/docker.js";
import { costRoutes } from "./routes/costs.js";
import { githubHook, deliveryRoutes } from "./routes/deliveries.js";
import { analysisRoutes } from "./routes/healthAnalysis.js";
import { requestContext } from "./middleware/requestContext.js";
import cors from "cors";
import express from "express";
import { errorMiddleware, HttpError } from "./middleware/errorMiddleware.js";
import { createAlertRoutes } from "./routes/alertRoutes.js";
import { createAuthRoutes } from "./routes/authRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import { createIncidentRoutes } from "./routes/incidentRoutes.js";
import { createMetricRoutes } from "./routes/metricRoutes.js";
import { createMonitorRoutes } from "./routes/monitorRoutes.js";
import { createServerRoutes } from "./routes/serverRoutes.js";

export function createApp({
  publicApiUrl, enrollmentTtl = 600, frontendUrl, jwtSecret, secureCookies, trustSingleProxy = false,
  metricRetentionDays = 30, onMetricStored, cloudWatch, beanstalk = false,
}) {
  const app = express();
  const origin = new URL(frontendUrl).origin;

  app.disable("x-powered-by");
  if (trustSingleProxy) app.set("trust proxy", 1);
  // Only nginx can reach Node, and only the ALB can reach nginx.
  if (beanstalk) app.set("trust proxy", 2);
  app.locals.installation = { publicApiUrl, enrollmentTtl, verifyRelease: secureCookies };
  app.use(requestContext());
  app.use(releaseRoutes());
  app.use("/api/v1/webhooks/github",githubHook());
  app.use(cors({ origin }));
  app.use("/api/v1/health", healthRoutes);
  app.use("/api/v1", (request, response, next) => {
    const requestOrigin = request.get("origin");
    const fetchSite = request.get("sec-fetch-site");
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      const foreignOrigin = requestOrigin ? requestOrigin !== origin : fetchSite && fetchSite !== "same-origin";
      if (foreignOrigin) {
        throw new HttpError(403, "This request must come from the CloudPulse frontend.");
      }
    }

    next();
  });
  app.use("/api/v1/docker", dockerRoutes(jwtSecret, Math.min(30, Math.max(1, Number(process.env.CONTAINER_RETENTION_DAYS) || 7))));
  app.use("/api/v1", express.json({ limit: "16kb" }));
  app.use("/api/v1/agent", agentRoutes());
  app.use("/api/v1/costs",costRoutes(jwtSecret));
  app.use("/api/v1/deployments",deliveryRoutes(jwtSecret));
  app.use("/api/v1/infrastructure-health",analysisRoutes(jwtSecret));
  app.use("/api/v1/auth", createAuthRoutes({ jwtSecret, secureCookies }));
  app.use("/api/v1/servers", createServerRoutes(jwtSecret, cloudWatch));
  app.use("/api/v1/metrics", createMetricRoutes(metricRetentionDays, onMetricStored));
  app.use("/api/v1/monitors", createMonitorRoutes(jwtSecret));
  app.use("/api/v1/alerts", createAlertRoutes(jwtSecret));
  app.use("/api/v1/incidents", createIncidentRoutes(jwtSecret));
  app.use("/api/v1", (_request, _response, next) => next(new HttpError(404, "Endpoint not found.")));
  app.use(errorMiddleware);

  return app;
}
