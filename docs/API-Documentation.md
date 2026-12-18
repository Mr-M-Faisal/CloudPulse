# CloudPulse API

## Advanced monitoring routes

Use the same /api/v1 prefix. Unless marked otherwise, these routes require the existing signed session cookie, enforce ownership and allow 90 requests per minute per user per route group. State-changing browser calls require the configured frontend origin. Ordinary JSON is limited to 16 KiB. Errors use a message field. Use the current session and avoid logging request bodies.

| Method and route | Purpose |
| --- | --- |
| POST /docker/samples | Active agent Bearer credential, matching serverId, state, optional collected epoch seconds and items. 128 KiB, 100 containers, four calls per minute per server. Returns 201 or 200 for older or repeated snapshots |
| GET /docker/:server | Latest inventory and watch rules |
| GET /docker/:server/history/:container | Full 64-character hex ID and range of 1h, 6h, 24h or 7d |
| PUT /docker/:server/rules | Upsert by name, with cpu, memory, restarts, cooldown and emailEnabled |
| DELETE /docker/:server/rules/:id | Disable a watch |
| GET /costs and GET /costs/:id | Account summaries, principal and budgets, or selected cached account |
| POST /costs | Prepare trust using account, role, region and inventory. Returns 201 and a connection-specific external ID |
| POST /costs/:id/enable | Requires acceptCharges true. Confirms account identity and starts recurring sync |
| POST /costs/:id/sync | Explicit refresh with six-hour cooldown |
| POST /costs/:id/budgets | Monthly name, currency, amount, warning, critical and emailEnabled |
| DELETE /costs/budgets/:id or DELETE /costs/:id | Remove budget or disconnect AWS after unlinking delivery projects |
| POST /deployments/discover | Provider and token with optional team, or provider and AWS connection account ID. Include remote for GitHub workflow discovery |
| POST /deployments | Verified project remote, provider credentials, branch, workflow, environment, servers, monitors, policy and optional GitHub hook secret |
| GET /deployments | Up to 200 runs with optional project and exclusive ISO UTC before cursor |
| PUT /deployments/:id | Replace environment, servers, monitors and policy (failures, minutes, rate, degradation, emailEnabled) |
| PUT /deployments/:id/credentials | Verify replacement token for the same project and optional new GitHub hook secret |
| POST /deployments/:id/sync and DELETE /deployments/:id | Refresh or disconnect and remove run history |
| GET /deployments/runs/:id | Owned run with minutes from 5 to 60, default 15 |
| POST /webhooks/github/:id | Project-specific raw signed GitHub payload only. HMAC-SHA256, 256 KiB, 60 requests per minute per IP. See [headers and setup](GitHub-Integration.md) |
| GET /infrastructure-health | page from 1 to 10000, five hosts per page. window in minutes, 15, 60, 1440 or 10080 |
| POST /infrastructure-health/acknowledge | Owner-scoped key, up to 320 characters, expires after seven days |

Existing POST /metrics accepts optional diskTotal and diskFree byte counts. Chart responses can include successful deployment markers. GET /health remains the separate public readiness endpoint.

## Core endpoints

Local base URL is `http://localhost:5000/api/v1`. From the browser, use the frontend's same-origin `/api/v1` path. Send JSON bodies with `Content-Type: application/json`.

| Method | Path | Request | Success |
|---|---|---|---|
| GET | `/health` | Public | `200` when MongoDB is connected, otherwise `503` |
| POST | `/auth/register` | `name`, `email`, `password` | `201`, session cookie and `{ user }` |
| POST | `/auth/login` | `email`, `password` | `200`, session cookie and `{ user }` |
| GET | `/auth/me` | Session cookie | `200`, `{ user }` |
| POST | `/auth/socket-ticket` | Session cookie | `200`, `{ ticket }` for the Socket.IO handshake |
| POST | `/auth/logout` | Session cookie if present | `204`, browser session cookie cleared |
| GET | `/servers` | Session cookie | `200`, `{ servers }` |
| POST | `/servers` | Session cookie, `name`, optional `hostname` and `provider` | `201`, `{ server }` |
| POST | `/servers/:id/enrollment` | Owner session, `{}` or explicit `{"replace":true}` | 201 command, scriptUrl, expiresAt, no-store |
| GET | `/servers/:id/installation-status` | Owner session | 200 server and setup state |
| DELETE | `/servers/:id/enrollment` | Owner session | 204 cancel staged access |
| DELETE | `/servers/:id/agent` | Owner session | 204 revoke active and pending access |
| POST | `/agent/enroll` | Installer only, setup bearer and serverId, no cookies or browser headers | 201 permanent agent credential |
| POST | `/agent/installation-status` | Setup or staged bearer, serverId and state failed | 204 invalidate incomplete setup |
| GET | `/servers/:id` | Session cookie | `200`, `{ server }` |
| DELETE | `/servers/:id` | Session cookie | `204` |
| POST | `/metrics` | Agent bearer token and metrics payload | `201` for a new sample or `200` for a retry |
| GET | `/servers/:id/metrics` | Session cookie and optional history query | `200`, `{ metrics, nextBefore }` |
| GET | `/servers/:id/metrics/chart` | Session cookie and optional `range` | `200`, `{ from, to, bucketMinutes, points, latest }` |
| GET | `/servers/:id/cloudwatch` | Session cookie and optional `range` | `200`, optional EC2 CPU history for a mapped server |
| GET | `/monitors` | Session cookie | `200`, `{ monitors }` |
| POST | `/monitors` | Session cookie and monitor settings | `201`, `{ monitor }` |
| PATCH | `/monitors/:id` | Session cookie and changed settings | `200`, `{ monitor }` |
| GET | `/monitors/:id/checks` | Session cookie | `200`, `{ checks }` with up to 30 recent results |
| DELETE | `/monitors/:id` | Session cookie | `204` |
| GET | `/alerts` | Session cookie | `200`, `{ alerts }` |
| POST | `/alerts` | Session cookie and alert settings | `201`, `{ alert }` |
| PATCH | `/alerts/:id` | Session cookie and changed settings | `200`, `{ alert }` |
| DELETE | `/alerts/:id` | Session cookie | `204` |
| GET | `/incidents` | Session cookie and optional `status` | `200`, `{ incidents }` |
| PATCH | `/incidents/:id/acknowledge` | Session cookie | `200`, `{ incident }` |

A user contains `id`, `name`, and `email`. Account emails are normalized to lowercase. Passwords must have at least 12 characters and fit within 72 UTF‑8 bytes. The session cookie lasts 12 hours. Sign-out clears it in that browser.

A server contains `id`, `name`, `hostname`, `status`, `lastSeenAt`, and `createdAt`. The `hostname` field accepts a hostname or IP address. New servers have status `pending` and a null `lastSeenAt`. A valid reading sets the status to `online` and records the API receipt time. Only the installer can exchange a code. See [agent architecture](Agent-Architecture.md). Public downloads outside the API prefix are GET /install.sh and GET /agent/releases/:version/install.sh or agent.zip. Unbundled versions are unavailable.

Errors use `{ message }`. Protected endpoints return `401` for a missing or invalid session. Server details and deletion return `404` for an unknown server or a server owned by another account. Duplicate email registration returns `409`. Failed authentication requests can return `429`. Phase 2 rate limits use the API's connection address and in-process counters, so proxied login attempts can share a limit.

## Agent ingestion

Send `Authorization: Bearer <agent-token>` and the following JSON fields.

| Field | Format |
|---|---|
| `serverId` | Registered server ID that matches the token |
| `timestamp` | ISO 8601 sample time with a UTC offset |
| `cpuUsage`, `memoryUsage`, `diskUsage` | Percentages from 0 to 100 |
| `networkBytesSent`, `networkBytesReceived` | Nonnegative cumulative byte counters |
| `uptimeSeconds` | Nonnegative whole seconds |
| `hostname`, `os`, `agentVersion` | Optional reported host, OS and version strings |

Invalid or mismatched credentials return `401`. A successful submission returns `{ "status": "stored" }`. After the first submission, the same server ID and timestamp return `{ "status": "duplicate" }` and retain the original reading and receipt time. The API allows up to 30 submissions per minute per registered server. Samples more than five minutes ahead of API time or older than the configured retention window return `400`.

## Metric history

`GET /servers/:id/metrics` returns readings newest first with a batch size of 100 by default. Set `limit` to 1–1,000. Use optional `from` (inclusive) and `before` (exclusive) ISO timestamps. If there are more readings, send the response's `nextBefore` on the next request as the `before` value. The endpoint only returns data to the server's owner. After a server is removed, the history becomes inaccessible through the API and stored readings age out under the configured retention policy.

`GET /servers/:id/metrics/chart` accepts `1h`, `6h`, `24h`, and `7d`, using buckets of 1, 5, 15, and 60 minutes respectively. It defaults to `1h`. Points are sorted oldest first by bucket timestamp. Each point contains average CPU, memory, and disk readings, along with the last sample time, uptime, and cumulative network counters. `latest` contains the newest raw reading if one exists.

## Live metrics

Get a ticket through `POST /auth/socket-ticket`, then connect to the API origin with Socket.IO and send `{ ticket }` as handshake authentication. A ticket is valid for 60 seconds. The server emits `metric:updated` with the persisted reading and `lastSeenAt` for a new sample from a server the authenticated user owns. On reconnect, get a new ticket and reload history to catch up.

The server also emits `server:status` with `serverId`, `status`, and `statusUpdatedAt` for an offline or recovery transition.

## Reliability settings

- Monitor creation takes `name`, `url`, and `authorized: true`. A URL change also requires the authorization confirmation. Optional settings include `intervalSeconds` (60–3600, default 60), `failureThreshold` (1–5, default 2), `expectedStatus` (an exact status code or null for any 2xx), `emailEnabled`, and `enabled`. HTTP redirects are evaluated as responses to the original request. Checks record availability, status code, elapsed milliseconds, and a failure reason when present.
- Alert creation takes `name`, `serverId`, `metric` (`cpuUsage`, `memoryUsage`, or `diskUsage`), and `threshold` (0–100 inclusive). Optional settings include `consecutiveReadings` (1–10, default 2), `emailEnabled`, and `enabled`. The threshold opens an incident when the metric is at or above the configured value for the required consecutive readings. A value below the threshold resolves it.
- Incident history returns up to 100 results, newest first. The `status` filter accepts `open` or `resolved`. Acknowledgement records when the user reviewed the incident. Its state changes to resolved when its trigger recovers or its configuration is removed or changed.
- Email can be queued, sending, sent, or failed. With SMTP configured, transient delivery failures retry up to five attempts. Opening mail is processed before recovery mail for the same incident. Incident updates and monitor or rule mutations are scoped to the signed-in owner.

## Optional EC2 CPU history

`GET /servers/:id/cloudwatch` accepts the same ranges as chart history. It returns `{ available, periodSeconds, points }` for a server mapped to an EC2 instance. Points contain an ISO timestamp and the average CPU percentage. The period is 300 seconds for ranges up to 24 hours and 3600 seconds for 7 days. A server with no configured integration returns `{ available: false, points: [] }`. Ownership is required in both cases. An unavailable CloudWatch provider returns HTTP 503.
