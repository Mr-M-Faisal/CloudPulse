import { HttpError } from "../middleware/errorMiddleware.js";
import { getMetricChart, ingestMetric, listMetrics } from "../services/metricService.js";
import { metricChartSchema, metricHistorySchema } from "../validators/metricValidator.js";

export function acceptMetric(retentionDays, onMetricStored) {
  return async (request, response) => {
    const { stored, historical, ownerId, reading } = await ingestMetric(request.agent, request.validatedBody, retentionDays);
    if (stored && !historical) onMetricStored?.(ownerId, reading);
    response.status(stored ? 201 : 200).json({ status: stored ? "stored" : "duplicate" });
  };
}

export async function history(request, response) {
  const query = metricHistorySchema.safeParse(request.query);
  if (!query.success) {
    throw new HttpError(400, "Use ISO timestamps for from and before, and a limit from 1 to 1000.");
  }

  response.json(await listMetrics(request.userId, request.params.id, query.data));
}

export async function chart(request, response) {
  const query = metricChartSchema.safeParse(request.query);
  if (!query.success) {
    throw new HttpError(400, "Use a chart range of 1h, 6h, 24h, or 7d.");
  }

  response.json(await getMetricChart(request.userId, request.params.id, query.data.range));
}
