import { api } from "@/lib/axios";

export const createMonitor = (fields) => api.post("/monitors", fields);
export const updateMonitor = (id, fields) => api.patch(`/monitors/${id}`, fields);
export const removeMonitor = (id) => api.delete(`/monitors/${id}`);

export async function getHealthChecks(id) {
  return (await api.get(`/monitors/${id}/checks`)).data.checks;
}
