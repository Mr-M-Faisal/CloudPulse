import { api } from "@/lib/axios";

export function loginUser(credentials) {
  return api.post("/auth/login", credentials);
}

export function registerUser(credentials) {
  return api.post("/auth/register", credentials);
}

export function logoutUser() {
  return api.post("/auth/logout");
}

export async function getSocketTicket(signal) {
  const { data } = await api.post("/auth/socket-ticket", null, { signal });
  return data.ticket;
}
