import { HttpError } from "../middleware/errorMiddleware.js";
import { ingestMetric, listMetrics } from "../services/metricService.js";
import { metricHistorySchema } from "../validators/metricValidator.js";

export function acceptMetric(retentionDays) {
  return async (request, response) => {
    const stored = await ingestMetric(request.agent, request.validatedBody, retentionDays);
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
