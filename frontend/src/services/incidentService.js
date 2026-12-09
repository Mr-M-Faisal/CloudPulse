import { api } from "@/lib/axios";

export const acknowledgeIncident = (id) => api.patch(`/incidents/${id}/acknowledge`);
