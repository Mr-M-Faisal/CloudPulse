import { getServer, listServers, registerServer, removeServer } from "../services/serverService.js";

export async function list(request, response) {
  const servers = await listServers(request.userId);
  response.json({ servers });
}

export async function register(request, response) {
  const result = await registerServer(request.userId, request.validatedBody);
  response.status(201).json(result);
}

export async function details(request, response) {
  const server = await getServer(request.userId, request.params.id);
  response.json({ server });
}

export async function remove(request, response) {
  await removeServer(request.userId, request.params.id);
  response.status(204).end();
}
