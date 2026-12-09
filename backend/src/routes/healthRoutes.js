import { Router } from "express";
import { isDatabaseConnected } from "../config/db.js";

const router = Router();

router.get("/", (_request, response) => {
  const connected = isDatabaseConnected();
  response.set("Cache-Control", "no-store").status(connected ? 200 : 503).json({
    status: connected ? "ok" : "unavailable",
    database: connected ? "connected" : "disconnected",
  });
});

export default router;
