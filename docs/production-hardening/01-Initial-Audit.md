# Initial audit · a27499e

Local baseline, Windows, Node 24.21.0. Both prior topic branches were merged. GitHub requires a PR on main. No live testing or account access. Untracked instruction files excluded. Baseline passed 23 backend tests with disposable MongoDB, 14 Python tests, 5 UI utility tests, release verification for 1.1.0, installer and Beanstalk shell syntax, lint and Next production build. Retry fixture warnings were expected. The previous Chrome run at this revision passed after narrowing selector matches. The current branch gets a fresh browser run before delivery.

## Scope

Express routes, controllers, models, jobs, services, sockets, shared agent code, installer, tests, release assets, deployment files, templates, CI, protected Next routes and monitoring hooks were reviewed by inventory and targeted source inspection. No separate PDF generator or server-group CRUD was found. Server comparison, monitoring, delivery and cost tracking, infrastructure health and browser preferences exist. Runtime cloud roles, provider accounts, historical Git secrets and backup availability are outside the local evidence.

## Findings before changes

P0 critical, P1 high, P2 medium, P3 low. No confirmed P0. Severity reflects impact in this application. Risk in the fifth column concerns implementing the fix.

| ID | Evidence and cause | Severity and impact | Proposed correction | Change risk | Verification |
|---|---|---|---|---|---|
| A1 | serverService hydrates every server even for ownership checks. metricService always reads deployment runs even with zero projects. healthAnalysis repeats these reads per host | P2 unnecessary query and allocation costs | Lean public projection, skip impossible queries, bound heavy work | Medium, public ID shape | Contract tests and command counts |
| A2 | Server listing lacks a bounded option. History chart aggregation has no execution budget. Incident sort includes an ID tie break absent from the owner index | P2 large fleet and history latency | Opt-in bounded pages, query budget and explain evidence | Medium, pagination compatibility | Owner fixtures and explain |
| A3 | app.js lacks common response headers. Chart and monitor creation routes lack per-account throttles. Error middleware classifies unsupported encodings as 500 | P2 avoidable resource pressure and misleading failures | Scoped budgets and defensive response handling | Medium, proxies and clients | Local status, rate and browser tests |
| A4 | metricService writes status and metadata on every inserted delayed sample. Alert processing sorts by receipt even when the agent time moves backwards | P1 stale readings can overwrite host metadata or trigger obsolete alerts | Monotonic host metadata and evaluation watermark while preserving delayed history | Medium, agent clock and legacy records | Delayed, repeated and concurrent fixtures |
| A5 | notificationJob only claims attempts below five. A crash after the fifth lease leaves sending status forever, blocking recovery | P1 permanent outbox stall | Finalize expired exhausted leases without resending | Low, delivery outcome unknown | Expired lease and queued recovery test |
| A6 | shutdown awaits jobs and sockets without deadline. Health only checks database state. No pool checkout deadline | P2 stalled deployment and queued requests | Drain flag, hard deadline and finite checkout | Medium, slow operations | Local shutdown and unavailable database checks |
| A7 | useSocket has a fixed retry timer after ticket rejection. useMetricChart listens for every sample even while hidden | P2 repeated traffic and wasted chart reads | Jitter, cap and visibility-aware catch-up | Medium, live recovery | Browser reconnect and history |
| A8 | error and job logs use unstructured exception names. No request correlation. Frontend CI misses the new tests | P3 weak diagnostics and regression coverage | Allowlisted structured failures, run tests in CI | Low | Redaction, syntax and local tests |

Existing protections include bcrypt, scoped HS256 tokens, short socket tickets, owner rooms, pinned public DNS, no redirects, response body disposal, signed webhooks, unique incident and telemetry indexes, single-use setup exchange and staged replacement. No production secrets confirmed in the scoped tracked-file pattern review. The CLI reported one documentation example match. This is not a comprehensive leak assessment.
