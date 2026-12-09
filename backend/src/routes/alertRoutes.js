import { Router } from "express";
import { create, list, remove, update } from "../controllers/alertController.js";
import { requireUser } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validationMiddleware.js";
import { createAlertSchema, updateAlertSchema } from "../validators/alertValidator.js";

export function createAlertRoutes(jwtSecret) {
  const router = Router();
  router.use(requireUser(jwtSecret));
  router.get("/", list);
  router.post("/", validateBody(createAlertSchema), create);
  router.patch("/:id", validateBody(updateAlertSchema), update);
  router.delete("/:id", remove);
  return router;
}
