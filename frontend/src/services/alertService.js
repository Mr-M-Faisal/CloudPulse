import { api } from "@/lib/axios";

export const createAlert = (fields) => api.post("/alerts", fields);
export const updateAlert = (id, fields) => api.patch(`/alerts/${id}`, fields);
export const removeAlert = (id) => api.delete(`/alerts/${id}`);
