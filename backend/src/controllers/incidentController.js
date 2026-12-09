import { acknowledgeIncident, listIncidents } from "../services/incidentService.js";
import { HttpError } from "../middleware/errorMiddleware.js";

export async function list(request, response) {
  const { status } = request.query;
  if (status !== undefined && !["open", "resolved"].includes(status)) {
    throw new HttpError(400, "Use an incident status of open or resolved.");
  }
  response.json({ incidents: await listIncidents(request.userId, status) });
}

export async function acknowledge(request, response) {
  response.json({ incident: await acknowledgeIncident(request.userId, request.params.id) });
}
