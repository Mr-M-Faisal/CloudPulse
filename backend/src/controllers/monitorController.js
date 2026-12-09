import { createMonitor, listHealthChecks, listMonitors, removeMonitor, updateMonitor } from "../services/monitorService.js";

export async function list(request, response) {
  response.json({ monitors: await listMonitors(request.userId) });
}

export async function create(request, response) {
  response.status(201).json({ monitor: await createMonitor(request.userId, request.validatedBody) });
}

export async function update(request, response) {
  response.json({ monitor: await updateMonitor(request.userId, request.params.id, request.validatedBody) });
}

export async function remove(request, response) {
  await removeMonitor(request.userId, request.params.id);
  response.status(204).end();
}

export async function checks(request, response) {
  response.json({ checks: await listHealthChecks(request.userId, request.params.id) });
}
