import { Router } from "express";
import { acceptMetric } from "../controllers/metricController.js";
import { requireAgent } from "../middleware/agentAuthMiddleware.js";
import { agentMetricRateLimit } from "../middleware/rateLimitMiddleware.js";
import { validateBody } from "../middleware/validationMiddleware.js";
import { metricSchema } from "../validators/metricValidator.js";

export function createMetricRoutes(retentionDays, onMetricStored) {
  const router = Router();

  router.post("/", validateBody(metricSchema), requireAgent, agentMetricRateLimit(), acceptMetric(retentionDays, onMetricStored));

  return router;
}
