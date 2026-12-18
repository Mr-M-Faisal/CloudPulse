import { z } from "zod";
import { getServer, listServers, registerServer, removeServer } from "../services/serverService.js";
import { metricChartSchema } from "../validators/metricValidator.js";
import { HttpError } from "../middleware/errorMiddleware.js";

const positive = max => z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().max(max));
const paging = z.object({ page: positive(10000).optional(), limit: positive(100).optional() });

export async function list(request, response) {
  const parsed = paging.safeParse(request.query);
  if (!parsed.success) throw new HttpError(400, "Use page 1–10000 and limit 1–100.");
  const { page, limit } = parsed.data;
  response.json(await listServers(request.userId, { page, limit: limit ?? (page ? 50 : undefined) }));
}

export async function register(request, response) {
  const result = await registerServer(request.userId, request.validatedBody);
  response.status(201).json(result);
}

export async function details(request, response, cloudWatch) {
  const server = await getServer(request.userId, request.params.id);
  if (cloudWatch?.isEnabledFor(server.id)) server.cloudWatchAvailable = true;
  response.json({ server });
}

export async function cloudHistory(request, response, cloudWatch) {
  const server = await getServer(request.userId, request.params.id);
  const query = metricChartSchema.safeParse(request.query);
  if (!query.success) throw new HttpError(400, "Use a CloudWatch range of 1h, 6h, 24h, or 7d.");

  const history = cloudWatch
    ? await cloudWatch.cpuHistory(server.id, query.data.range)
    : { available: false, points: [] };
  response.json(history);
}

export async function remove(request, response) {
  await removeServer(request.userId, request.params.id);
  response.status(204).end();
}
