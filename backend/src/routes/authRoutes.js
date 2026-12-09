import { Router } from "express";
import { createAuthController } from "../controllers/authController.js";
import { requireUser } from "../middleware/authMiddleware.js";
import { authRateLimit } from "../middleware/rateLimitMiddleware.js";
import { validateBody } from "../middleware/validationMiddleware.js";
import { loginSchema, registerSchema } from "../validators/authValidator.js";

export function createAuthRoutes(options) {
  const router = Router();
  const controller = createAuthController(options);
  const limitAttempts = authRateLimit();

  router.post("/register", limitAttempts, validateBody(registerSchema), controller.register);
  router.post("/login", limitAttempts, validateBody(loginSchema), controller.login);
  router.get("/me", requireUser(options.jwtSecret), controller.currentUser);
  router.post("/socket-ticket", requireUser(options.jwtSecret), controller.socketTicket);
  router.post("/logout", controller.logout);

  return router;
}
