import { createAlert, listAlerts, removeAlert, updateAlert } from "../services/alertService.js";

export async function list(request, response) {
  response.json({ alerts: await listAlerts(request.userId) });
}

export async function create(request, response) {
  response.status(201).json({ alert: await createAlert(request.userId, request.validatedBody) });
}

export async function update(request, response) {
  response.json({ alert: await updateAlert(request.userId, request.params.id, request.validatedBody) });
}

export async function remove(request, response) {
  await removeAlert(request.userId, request.params.id);
  response.status(204).end();
}
