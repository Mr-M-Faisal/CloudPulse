import { Router } from "express";
import { acknowledge, list } from "../controllers/incidentController.js";
import { requireUser } from "../middleware/authMiddleware.js";

export function createIncidentRoutes(jwtSecret) {
  const router = Router();
  router.use(requireUser(jwtSecret));
  router.get("/", list);
  router.patch("/:id/acknowledge", acknowledge);
  return router;
}
