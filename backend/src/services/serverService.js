import mongoose from "mongoose";
import { Server } from "../models/Server.js";
import { AlertRule } from "../models/AlertRule.js";
import { HttpError } from "../middleware/errorMiddleware.js";
import { generateAgentToken } from "../utils/generateAgentToken.js";
import { closeServerIncidents } from "./incidentService.js";

function publicServer(server) {
  return {
    id: server.id,
    name: server.name,
    hostname: server.hostname,
    status: server.status,
    statusUpdatedAt: server.updatedAt,
    lastSeenAt: server.lastSeenAt,
    createdAt: server.createdAt,
  };
}

function ownerQuery(userId, id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new HttpError(400, "Invalid server ID.");
  }

  return { owner: userId, _id: id };
}

export async function listServers(userId) {
  const servers = await Server.find({ owner: userId }).sort({ createdAt: -1, _id: -1 });
  return servers.map(publicServer);
}

export async function registerServer(userId, { name, hostname }) {
  const { token, hash } = generateAgentToken();
  const server = await Server.create({ owner: userId, name, hostname, agentTokenHash: hash });
  return { server: publicServer(server), agentToken: token };
}

export async function getServer(userId, id) {
  const server = await Server.findOne(ownerQuery(userId, id));
  if (!server) {
    throw new HttpError(404, "Server not found.");
  }

  return publicServer(server);
}

export async function removeServer(userId, id) {
  const { deletedCount } = await Server.deleteOne(ownerQuery(userId, id));
  if (!deletedCount) {
    throw new HttpError(404, "Server not found.");
  }

  await Promise.all([AlertRule.deleteMany({ serverId: id, owner: userId }), closeServerIncidents(id)]);
}
