import { Router } from "express";
import { details, list, register, remove } from "../controllers/serverController.js";
import { chart, history } from "../controllers/metricController.js";
import { requireUser } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validationMiddleware.js";
import { serverRegistrationSchema } from "../validators/serverValidator.js";

export function createServerRoutes(jwtSecret) {
  const router = Router();

  router.use(requireUser(jwtSecret));
  router.get("/", list);
  router.post("/", validateBody(serverRegistrationSchema), register);
  router.get("/:id/metrics/chart", chart);
  router.get("/:id/metrics", history);
  router.get("/:id", details);
  router.delete("/:id", remove);

  return router;
}
