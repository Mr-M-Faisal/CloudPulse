import { createHash, randomBytes } from "node:crypto";

export function generateAgentToken() {
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token, "ascii").digest("hex");

  return { token, hash };
}
