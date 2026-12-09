import { sessionCookie, verifyToken } from "../utils/generateToken.js";
import { HttpError } from "./errorMiddleware.js";

export function requireUser(secret) {
  return (request, _response, next) => {
    const session = request.get("cookie")?.split(";").map((item) => item.trim())
      .find((item) => item.startsWith(`${sessionCookie}=`));

    try {
      request.userId = verifyToken(session?.slice(sessionCookie.length + 1), secret);
    } catch {
      throw new HttpError(401, "Sign in to continue.");
    }

    next();
  };
}
