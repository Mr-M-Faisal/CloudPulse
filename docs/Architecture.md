# CloudPulse architecture

The frontend, backend, and Linux monitoring agent share a repository and have independent runtimes. The Phase 1 development stack runs Next.js on port 3000, Express on port 5000, and MongoDB on port 27017. MongoDB Atlas can replace the local database through backend configuration.

## Phase 1 request flow

The frontend service status panel calls `GET /api/v1/health` on the Express backend. The backend checks the Mongoose connection state and returns HTTP 200 with `database: "connected"` or HTTP 503 with `database: "disconnected"`. Express starts after connecting to MongoDB. The frontend reports the API as unavailable when it cannot reach it.

In the backend, `server.js` validates its environment and starts the database connection and HTTP listener. `src/app.js` configures Express and mounts the versioned router. `src/config/db.js` manages the database connection.

## Phase 2 identity and server registration

Next.js proxies browser requests under `/api/v1` to Express so the browser and its session cookie share an origin. Express authenticates users with bcrypt password hashes and a signed JWT in an HTTP-only cookie. The Next.js dashboard also verifies the current session with Express before rendering.

MongoDB enforces unique account emails. Server records carry an owner ID and a SHA-256 hash of the agent token. The Express services scope every server read and delete by the authenticated owner. Registration returns the raw token once and marks the server pending setup.

## Planned monitoring flow

Phase 3 adds agent telemetry ingestion and stores validated metrics in MongoDB. The dashboard will read historical metrics through REST and receive live updates over authenticated Socket.IO connections. Scheduled background jobs will check authorized endpoints, detect offline servers, and evaluate alert rules.
