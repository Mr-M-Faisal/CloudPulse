import { io } from "socket.io-client";

export function createMetricSocket(auth) {
  const configuredUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
  const url = configuredUrl === "same-origin" ? window.location.origin : configuredUrl || "http://localhost:5000";
  return io(url, {
    autoConnect: false,
    auth,
    transports: ["websocket", "polling"],
    tryAllTransports: true,
  });
}
