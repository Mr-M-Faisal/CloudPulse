import { retryNotification } from "../services/incidentService.js";
import { accountLimit } from "../middleware/rateLimitMiddleware.js";
import { Router } from "express";
import { acknowledge, list } from "../controllers/incidentController.js";
import { requireUser } from "../middleware/authMiddleware.js";

export function createIncidentRoutes(jwtSecret) {
  const router = Router();
  router.use(requireUser(jwtSecret));
  router.get("/", list);
  router.patch("/:id/acknowledge", acknowledge);
  router.post("/:id/email/:event/retry", accountLimit(5), async (request, response) => {
    await retryNotification(request.userId, request.params.id, request.params.event);
    response.sendStatus(202);
  });
  return router;
}
