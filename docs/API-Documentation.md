# CloudPulse API

Local base URL is `http://localhost:5000/api/v1`. From the browser, use the frontend's same-origin `/api/v1` path. Send JSON bodies with `Content-Type: application/json`.

| Method | Path | Request | Success |
|---|---|---|---|
| GET | `/health` | Public | `200` when MongoDB is connected, otherwise `503` |
| POST | `/auth/register` | `name`, `email`, `password` | `201`, session cookie and `{ user }` |
| POST | `/auth/login` | `email`, `password` | `200`, session cookie and `{ user }` |
| GET | `/auth/me` | Session cookie | `200`, `{ user }` |
| POST | `/auth/logout` | Session cookie if present | `204`, browser session cookie cleared |
| GET | `/servers` | Session cookie | `200`, `{ servers }` |
| POST | `/servers` | Session cookie, `name`, `hostname` | `201`, `{ server, agentToken }` |
| GET | `/servers/:id` | Session cookie | `200`, `{ server }` |
| DELETE | `/servers/:id` | Session cookie | `204` |
| POST | `/metrics` | Agent bearer token and metrics payload | `201` for a new sample or `200` for a retry |
| GET | `/servers/:id/metrics` | Session cookie and optional history query | `200`, `{ metrics, nextBefore }` |

A user contains `id`, `name`, and `email`. Account emails are normalized to lowercase. Passwords must have at least 12 characters and fit within 72 UTF‑8 bytes. The session cookie lasts 12 hours. Sign-out clears it in that browser.

A server contains `id`, `name`, `hostname`, `status`, `lastSeenAt`, and `createdAt`. The `hostname` field accepts a hostname or IP address. New servers have status `pending` and a null `lastSeenAt`. A valid reading sets the status to `online` and records the API receipt time. The create response is the only response that includes the agent token. Keep this token out of logs and shared files.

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
| `hostname`, `os` | Optional reported host and OS strings |

Invalid or mismatched credentials return `401`. A successful submission returns `{ "status": "stored" }`. After the first submission, the same server ID and timestamp return `{ "status": "duplicate" }` and retain the original reading and receipt time. The API allows up to 30 submissions per minute per registered server. Samples more than five minutes ahead of API time or older than the configured retention window return `400`.

## Metric history

`GET /servers/:id/metrics` returns readings newest first with a batch size of 100 by default. Set `limit` to 1–1,000. Use optional `from` (inclusive) and `before` (exclusive) ISO timestamps. If there are more readings, send the response's `nextBefore` on the next request as the `before` value. The endpoint only returns data to the server's owner. After a server is removed, the history becomes inaccessible through the API and stored readings age out under the configured retention policy.
