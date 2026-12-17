# CloudPulse database schema

CloudPulse uses MongoDB with Mongoose schemas. The backend initializes its collections and indexes before opening the HTTP listener.

| Collection | Contents | Indexes and retention |
|---|---|---|
| `users` | Name, normalized email, and bcrypt password hash | Unique email |
| `enrollments` | Owner, server, temporary code hash and expiresAt | Unique hash and TTL on expiresAt only. The server generation and explicit deadline also gate exchange. |
| `servers` | Owner, optional hostname and provider, reported hostname and OS, agent version, installedAt, active and pending key hashes, setupId, setupState, setupExpiresAt, status and lastSeenAt | Owner and creation time for listing. Status and receipt time for offline checks |
| `metrics` | Sample and receipt timestamps, CPU, memory, disk, network counters, and uptime | Unique server and sample timestamp for replay safety. Server and receipt time for rule evaluation. TTL on the stored expiration date |
| `monitors` | Owner, endpoint, schedule, expected HTTP status, recent outcome, and check lease | Owner and creation time for listing. Enabled state and next scheduled check for the worker |
| `healthchecks` | Endpoint check time, status, latency, and failure reason | Monitor and check time for history. A 30-day TTL on check time |
| `alertrules` | Server, owner, threshold, consecutive reading count, notification preference, and evaluation cursor | Owner and creation time for listing. Server ID for removal |
| `incidents` | Trigger, owner, opened, acknowledged, and resolved dates, and embedded email delivery records | One open incident per trigger through a partial unique index. Due-time indexes for mail delivery |

Changing `METRIC_RETENTION_DAYS` applies to newly stored readings. MongoDB removes expired readings and health checks through its TTL monitor, so expired documents may briefly remain while cleanup runs. Server removal invalidates the agent credential, removes its alert rules, and resolves its open incidents. Recorded readings expire under their existing TTL.

For a restore exercise, use an isolated MongoDB deployment and point a test API at the restored database. Verify readiness, sign-in, ownership, metric history, and incident history before switching a live API. Keep SMTP disabled during restore validation so queued incident emails stay in the test database.
