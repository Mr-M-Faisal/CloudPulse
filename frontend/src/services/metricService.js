import { api } from "@/lib/axios";

export async function getMetricChart(serverId, range, signal) {
  const response = await api.get(`/servers/${encodeURIComponent(serverId)}/metrics/chart`, {
    params: { range },
    signal,
  });
  return response.data;
}
