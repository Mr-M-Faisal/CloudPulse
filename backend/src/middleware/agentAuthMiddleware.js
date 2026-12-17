import { Server } from "../models/Server.js";
import { hashAgentToken } from "../utils/generateAgentToken.js";
import { HttpError } from "./errorMiddleware.js";

export async function requireAgent(request, _response, next) {
  const token = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(request.get("authorization"))?.[1];
  if (!token) {
    throw new HttpError(401, "Invalid agent credentials.");
  }

  const agent = {
    _id: request.validatedBody.serverId,
    agentTokenHash: hashAgentToken(token),
  };
  if (await Server.exists(agent)) {
    request.agent = agent;
  } else {
    const pending = { _id: agent._id, pendingTokenHash: agent.agentTokenHash };
    if (!await Server.exists(pending)) throw new HttpError(401, "Invalid agent credentials.");
    request.agent = pending;
  }
  next();
}
