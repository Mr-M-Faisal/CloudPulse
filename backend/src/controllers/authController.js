import { readSession } from "../middleware/authMiddleware.js";
import { getUser, loginUser, registerUser } from "../services/authService.js";
import { generateSocketTicket, generateToken, sessionCookie, sessionSeconds } from "../utils/generateToken.js";

export function createAuthController({ jwtSecret, secureCookies }) {
  const cookie = { httpOnly: true, secure: secureCookies, sameSite: "lax", path: "/" };

  function sendSession(response, user, status) {
    const token = generateToken(user.id, jwtSecret);
    response.cookie(sessionCookie, token, { ...cookie, maxAge: sessionSeconds * 1000 });
    response.status(status).json({ user });
  }

  return {
    async register(request, response) {
      const user = await registerUser(request.validatedBody);
      sendSession(response, user, 201);
    },

    async login(request, response) {
      const user = await loginUser(request.validatedBody);
      sendSession(response, user, 200);
    },

    async currentUser(request, response) {
      const user = await getUser(request.userId);
      response.json({ user });
    },

    async socketTicket(request, response) {
      await getUser(request.userId);
      response.json({ ticket: generateSocketTicket(request.session, jwtSecret) });
    },

    logout(request, response) {
      // Idempotent logout still clears expired cookies.
      let session;
      try {
        session = readSession(request, jwtSecret);
      } catch {
        session = null;
      }
      if (session) request.app.locals.io?.in("session:" + session.sessionId).disconnectSockets(true);
      response.clearCookie(sessionCookie, cookie).status(204).end();
    },
  };
}
