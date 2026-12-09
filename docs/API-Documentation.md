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

A user contains `id`, `name`, and `email`. Account emails are normalized to lowercase. Passwords must have at least 12 characters and fit within 72 UTF‑8 bytes. The session cookie lasts 12 hours. Sign-out clears it in that browser.

A server contains `id`, `name`, `hostname`, `status`, and `createdAt`. The `hostname` field accepts a hostname or IP address. New servers have status `pending`. The create response is the only response that includes the agent token. Keep this token out of logs and shared files.

Errors use `{ message }`. Protected endpoints return `401` for a missing or invalid session. Server details and deletion return `404` for an unknown server or a server owned by another account. Duplicate email registration returns `409`. Failed authentication requests can return `429`. Phase 2 rate limits use the API's connection address and in-process counters, so proxied login attempts can share a limit.
