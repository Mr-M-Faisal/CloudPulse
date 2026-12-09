import { createHash, randomBytes } from "node:crypto";

export function hashAgentToken(token) {
  return createHash("sha256").update(token, "ascii").digest("hex");
}

export function generateAgentToken() {
  const token = randomBytes(32).toString("base64url");

  return { token, hash: hashAgentToken(token) };
}
