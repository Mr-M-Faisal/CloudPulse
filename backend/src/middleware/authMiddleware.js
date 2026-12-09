import { sessionCookie, verifyToken } from "../utils/generateToken.js";
import { HttpError } from "./errorMiddleware.js";

export function requireUser(secret) {
  return (request, _response, next) => {
    const session = request.get("cookie")?.split(";").map((item) => item.trim())
      .find((item) => item.startsWith(`${sessionCookie}=`));

    try {
      request.session = verifyToken(session?.slice(sessionCookie.length + 1), secret);
      request.userId = request.session.userId;
    } catch {
      throw new HttpError(401, "Sign in to continue.");
    }

    next();
  };
}
