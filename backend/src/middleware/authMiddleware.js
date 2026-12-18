import { sessionCookie, verifyToken } from "../utils/generateToken.js";
import { HttpError } from "./errorMiddleware.js";

export function readSession(request, secret) {
  const session = request.get("cookie")?.split(";").map((item) => item.trim())
    .find((item) => item.startsWith(`${sessionCookie}=`));

  return verifyToken(session?.slice(sessionCookie.length + 1), secret);
}

export function requireUser(secret) {
  return (request, _response, next) => {
    try {
      request.session = readSession(request, secret);
      request.userId = request.session.userId;
    } catch {
      throw new HttpError(401, "Sign in to continue.");
    }

    next();
  };
}
