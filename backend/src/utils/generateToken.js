import jwt from "jsonwebtoken";

export const sessionCookie = "cloudpulse_session";
export const sessionSeconds = 12 * 60 * 60;

const tokenScope = { issuer: "cloudpulse", audience: "cloudpulse-web" };

export function generateToken(userId, secret) {
  return jwt.sign({}, secret, {
    ...tokenScope,
    algorithm: "HS256",
    subject: userId,
    expiresIn: sessionSeconds,
  });
}

export function verifyToken(token, secret) {
  const payload = jwt.verify(token, secret, { ...tokenScope, algorithms: ["HS256"] });

  if (typeof payload !== "object" || typeof payload.sub !== "string" || !/^[a-f\d]{24}$/i.test(payload.sub)) {
    throw new Error("Invalid session subject.");
  }

  return payload.sub;
}
