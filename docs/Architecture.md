# CloudPulse architecture

The frontend, backend, and Linux monitoring agent share a repository and have independent runtimes. The Phase 1 development stack runs Next.js on port 3000, Express on port 5000, and MongoDB on port 27017. MongoDB Atlas can replace the local database through backend configuration.

## Phase 1 request flow

The frontend service status panel calls `GET /api/v1/health` on the Express backend. The backend checks the Mongoose connection state and returns HTTP 200 with `database: "connected"` or HTTP 503 with `database: "disconnected"`. Express starts after connecting to MongoDB. The frontend reports the API as unavailable when it cannot reach it.

In the backend, `server.js` validates its environment and starts the database connection and HTTP listener. `src/app.js` configures Express and mounts the versioned router. `src/config/db.js` manages the database connection.

## Phase 2 identity and server registration

Next.js proxies browser requests under `/api/v1` to Express so the browser and its session cookie share an origin. Express authenticates users with bcrypt password hashes and a signed JWT in an HTTP-only cookie. The Next.js dashboard also verifies the current session with Express before rendering.

MongoDB enforces unique account emails. Server records carry an owner ID and a SHA-256 hash of the agent token. The Express services scope every server read and delete by the authenticated owner. Registration creates a pending server. A [one-time installation command](Agent-Architecture.md) connects the agent.

## Phase 3 telemetry

The agent reads system metrics with psutil and posts JSON to Express using a server-specific bearer token. The API verifies the token hash against the server ID, bounds timestamps and readings, and records when the latest new reading arrived. Tokens and their hashes stay out of metric responses.

Metrics use a MongoDB collection with a unique index on server ID and sample timestamp. That index makes retransmission safe, including concurrent retries. A TTL index expires stored readings according to the retention configured when each reading was first accepted. The history endpoint uses the server ownership check and returns newest readings first.

## Phase 4 monitoring dashboard

The overview and server details pages render Recharts from owner-scoped history. MongoDB aggregates CPU, memory, and disk percentages by the selected interval and returns the final uptime and network counters in each bucket. The dashboard derives network throughput from consecutive samples. It leaves gaps when counters reset or readings are missing.

The browser requests a 60-second Socket.IO ticket through the same-origin API proxy using its session cookie. Express signs this ticket for a separate audience from the web session. Socket.IO validates the ticket and joins the connection to a room based on its authenticated owner ID. The connection expires with the underlying session.

After the API stores a reading and updates the server heartbeat, it broadcasts the reading to that owner's room. The dashboard updates the latest values from the event and refreshes the chart history. It also reloads history after reconnecting.

## Phase 5 reliability jobs

The API schedules endpoint checks, offline detection, threshold evaluation, and SMTP delivery. Endpoint checks pin their connection to a validated public DNS address and use a single HTTP GET with a bounded timeout. A per-monitor lease limits concurrent probes and the last 30 days of check results are retained.

Threshold evaluation reads new samples in API receipt order and persists its cursor and consecutive breach count. Offline detection uses the latest agent receipt time. Status changes are published only to the server owner's Socket.IO room. Newly registered servers begin offline detection after their first reading.

Each monitor, rule, or offline server can have one open incident at a time. Failed conditions open an incident and recovery resolves it. Incidents retain acknowledgement and resolution timestamps. Notification records are stored inside the incident, so a transition and its email enqueue are written together. The email worker leases each message, sends it through the configured SMTP relay, and records delivery or a retry.

## Phase 6 packaging and deployment

The web and API images use separate build contexts and non-root runtimes. The Caddy gateway forwards API and WebSocket paths to Express and pages and static assets to Next.js. Browser requests share the gateway origin. Next.js reads protected data from the API over the Compose network. Local Compose includes MongoDB and a persistent volume. Production uses a managed MongoDB URI supplied to the API at runtime.

GitHub Actions verifies each component and runs a full-stack container smoke test before publication. The deployment workflow pulls the published image digests, waits for healthy app containers, and stores a pointer to the active release. It restores the previous release when the new containers fail their health checks.

Optional CloudWatch access uses the API's AWS credential chain. An operator binds CloudPulse server IDs to EC2 instance IDs. The API checks CloudPulse ownership before reading average EC2 CPU utilization. The dashboard requests this history on demand from the server detail page.
