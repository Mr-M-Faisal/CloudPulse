import mongoose from "mongoose";
import { Server } from "../models/Server.js";
import { AlertRule } from "../models/AlertRule.js";
import { HttpError } from "../middleware/errorMiddleware.js";
import { closeServerIncidents } from "./incidentService.js";

function publicServer(server) {
  return {
    id: server._id.toString(),
    name: server.name,
    hostname: server.hostname || server.detectedHostname || null,
    provider: server.provider,
    detectedHostname: server.detectedHostname,
    os: server.os,
    agentVersion: server.agentVersion,
    installedAt: server.installedAt,
    setupState: server.setupState === "waiting" && server.setupExpiresAt <= new Date() ? "expired" : server.setupState,
    setupExpiresAt: server.setupExpiresAt,
    status: server.status,
    statusUpdatedAt: server.updatedAt,
    lastSeenAt: server.lastSeenAt,
    createdAt: server.createdAt,
  };
}

export function ownerQuery(userId, id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new HttpError(400, "Invalid server ID.");
  }

  return { owner: userId, _id: id };
}

const publicFields = "name hostname provider detectedHostname os agentVersion installedAt setupState setupExpiresAt status updatedAt lastSeenAt createdAt";

export async function listServers(userId, { page = 1, limit } = {}) {
  const query = Server.find({ owner: userId }).select(publicFields).sort({ createdAt: -1, _id: -1 });
  if (limit) query.skip((page - 1) * limit).limit(limit + 1);
  const servers = await query.lean();
  return limit
    ? { servers: servers.slice(0, limit).map(publicServer), more: servers.length > limit }
    : { servers: servers.map(publicServer) };
}

export async function registerServer(userId, { name, hostname, provider }) {
  const server = await Server.create({ owner: userId, name, hostname, provider });
  return { server: publicServer(server) };
}

export async function getServer(userId, id) {
  const server = await Server.findOne(ownerQuery(userId, id)).select(publicFields).lean();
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

  await mongoose.models.ContainerWatch?.deleteMany({ serverId:id, owner:userId });
  await Promise.all([AlertRule.deleteMany({ serverId: id, owner: userId }), closeServerIncidents(id)]);
}
