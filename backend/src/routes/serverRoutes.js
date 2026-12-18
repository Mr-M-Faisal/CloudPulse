import { setupRoutes } from "./enrollmentRoutes.js";
import { accountLimit } from "../middleware/rateLimitMiddleware.js";
import { Router } from "express";
import { cloudHistory, details, list, register, remove } from "../controllers/serverController.js";
import { chart, history } from "../controllers/metricController.js";
import { requireUser } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validationMiddleware.js";
import { serverRegistrationSchema } from "../validators/serverValidator.js";

export function createServerRoutes(jwtSecret, cloudWatch) {
  const router = Router();

  router.use(requireUser(jwtSecret));
  router.use(setupRoutes());
  router.get("/", list);
  router.post("/", validateBody(serverRegistrationSchema), register);
  router.get("/:id/metrics/chart", accountLimit(120), chart);
  router.get("/:id/metrics", history);
  router.get("/:id/cloudwatch", (request, response) => cloudHistory(request, response, cloudWatch));
  router.get("/:id", (request, response) => details(request, response, cloudWatch));
  router.delete("/:id", remove);

  return router;
}
