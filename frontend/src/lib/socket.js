import { io } from "socket.io-client";

export function createMetricSocket(auth) {
  const url = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";
  return io(url, {
    autoConnect: false,
    auth,
    transports: ["websocket", "polling"],
    tryAllTransports: true,
  });
}
