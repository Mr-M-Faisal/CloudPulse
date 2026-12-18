import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

export const sessionCookie = "cloudpulse_session";
export const sessionSeconds = 12 * 60 * 60;

const tokenScope = { issuer: "cloudpulse", audience: "cloudpulse-web" };
const socketScope = { issuer: tokenScope.issuer, audience: "cloudpulse-socket" };
const ticketSeconds = 60;

export function generateToken(userId, secret) {
  return jwt.sign({}, secret, {
    ...tokenScope,
    algorithm: "HS256",
    subject: userId,
    jwtid: randomUUID(),
    expiresIn: sessionSeconds,
  });
}

function verifyScopedToken(token, secret, scope) {
  const payload = jwt.verify(token, secret, { ...scope, algorithms: ["HS256"] });

  if (typeof payload !== "object" || typeof payload.sub !== "string" ||
      !/^[a-f\d]{24}$/i.test(payload.sub) || !Number.isSafeInteger(payload.exp)) {
    throw new Error("Invalid session subject.");
  }

  return payload;
}

export function verifyToken(token, secret) {
  const payload = verifyScopedToken(token, secret, tokenScope);
  return { userId: payload.sub, expiresAt: payload.exp * 1000,
    sessionId: createHash("sha256").update(token).digest("hex") };
}

export function generateSocketTicket({ userId, expiresAt, sessionId }, secret) {
  return jwt.sign({ sessionExpiresAt: expiresAt, sessionId }, secret, {
    ...socketScope,
    algorithm: "HS256",
    subject: userId,
    expiresIn: ticketSeconds,
  });
}

export function verifySocketTicket(token, secret) {
  const payload = verifyScopedToken(token, secret, socketScope);
  if (!Number.isSafeInteger(payload.sessionExpiresAt) || payload.sessionExpiresAt <= Date.now()) {
    throw new Error("The session has expired.");
  }

  return { userId: payload.sub, sessionId: payload.sessionId, expiresAt: payload.sessionExpiresAt };
}
