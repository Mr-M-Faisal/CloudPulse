import { accountLimit } from "../middleware/rateLimitMiddleware.js";
import { Router } from "express";
import { checks, create, list, remove, update } from "../controllers/monitorController.js";
import { requireUser } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validationMiddleware.js";
import { createMonitorSchema, updateMonitorSchema } from "../validators/monitorValidator.js";

export function createMonitorRoutes(jwtSecret) {
  const router = Router();
  router.use(requireUser(jwtSecret));
  router.get("/", list);
  router.post("/", accountLimit(30), validateBody(createMonitorSchema), create);
  router.get("/:id/checks", checks);
  router.patch("/:id", validateBody(updateMonitorSchema), update);
  router.delete("/:id", remove);
  return router;
}
