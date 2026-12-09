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
