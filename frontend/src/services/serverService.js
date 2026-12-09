import { api } from "@/lib/axios";

export async function registerServer(details) {
  const response = await api.post("/servers", details);
  return response.data;
}

export function removeServer(id) {
  return api.delete(`/servers/${encodeURIComponent(id)}`);
}
