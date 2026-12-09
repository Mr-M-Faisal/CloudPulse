import { Server } from "socket.io";
import { verifySocketTicket } from "../utils/generateToken.js";
import { joinMetricRoom } from "./metricSocket.js";

export function createSocketServer(httpServer, { frontendUrl, jwtSecret }) {
  const origin = new URL(frontendUrl).origin;
  const io = new Server(httpServer, {
    cors: { origin, methods: ["GET", "POST"] },
    allowRequest(request, reply) {
      reply(null, !request.headers.origin || request.headers.origin === origin);
    },
  });

  io.use((socket, next) => {
    try {
      socket.data.session = verifySocketTicket(socket.handshake.auth?.ticket, jwtSecret);
    } catch {
      next(new Error("Live updates require a valid session."));
      return;
    }

    next();
  });
  io.on("connection", joinMetricRoom);

  return io;
}
