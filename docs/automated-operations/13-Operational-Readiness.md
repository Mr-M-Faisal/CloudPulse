# Self-healing operations delivery

**Decision: ready for review, awaiting remote CI and staging verification.** Do not promote production or the agent candidate from local evidence alone. Branch maintenance/self-healing-operations builds on maintenance/production-hardening at cd99535 (draft PR 3). Review the delta relative to that commit. Confirm the hardening base is incorporated before merging the follow-up.

## Scope and evidence

- **Implemented and verified locally.** Existing cron, leased outbox, unique keys, owner filters, server status reconciliation, agent retries and authenticated sockets were retained. New [health sampling](01-System-Health-Architecture.md), [failure classification](02-Automatic-Recovery-Policies.md), [resource-scoped backoff](04-Retry-and-Circuit-Breaker-Policies.md), [database handling](05-Database-Recovery.md), [job and mail controls](07-Background-Job-Recovery.md), widget retry and [adaptive recommendations](08-Adaptive-Monitoring.md) passed local checks. See [audit and matrix](03-Failure-Recovery-Matrix.md).
- **Measured change.** The previous boot path had one connection call. The new fault fixture stops after three attempts and succeeds when the third recovers. The former email path retried permanent rejection up to five times. The new test stops at one and permits a single guarded owner retry. Duplicate CloudWatch reads within the cache lifetime now use one mocked provider call. No matched production latency study or availability estimate. [Full scenario results](10-Automated-Testing.md).
- **Implemented and locally tested.** The [agent candidate](06-Agent-Recovery.md) is an isolated patch. The 1.1.0 installer and archive remain unchanged. No forced reinstall. No runtime dependency or mandatory infrastructure added. Playwright Core is pinned for CI browser control only. Existing lockfiles are unchanged.
- **Awaiting external verification.** GitHub workflows, Dependabot proposals, hosted API routing, real provider cooldowns, Linux service restart, staging deployment and Atlas restore rehearsal. No push, merge, production smoke test, customer infrastructure changes or real mail delivery.
- **Requires hosting configuration.** Restricted log access, retention, alert routing, independent availability monitoring and single active scheduler. Configure optional interval and RSS settings only as needed. [Maintenance](09-Maintenance-Runbook.md) and [escalation](11-Escalation-Policy.md).
- **Requires human authorization.** Reviews and merges, deployment, release, credential changes, resource changes and rollback. [Deployment and rollback](12-Disaster-Recovery.md). New database fields are additive. No destructive migration, new TTL or original measurement rewrite.
- **Not implemented.** Cross-instance scheduling, durable platform-wide event database, hosted administrator console, automatic infrastructure control, guaranteed mail receipt, automatic threshold adoption, paid prediction services or agent disk buffering. Recovery history survives restarts only through retained logs and existing persistent resource metadata. No promise of self-restart for a dead Render service.

## Files relative to cd99535

A indicates created, M modified. Test scratch data and existing untracked instruction files are excluded.

```text
A	.github/dependabot.yml
A	.github/workflows/operations.yml
A	.github/workflows/verify-release.yml
A	backend/src/operations/policy.js
A	backend/src/operations/runtime.js
A	backend/src/services/baseline.js
A	backend/tests/baseline.test.js
A	backend/tests/cloud-recovery.test.js
A	backend/tests/operations.test.js
A	docs/automated-operations/01-System-Health-Architecture.md
A	docs/automated-operations/02-Automatic-Recovery-Policies.md
A	docs/automated-operations/03-Failure-Recovery-Matrix.md
A	docs/automated-operations/04-Retry-and-Circuit-Breaker-Policies.md
A	docs/automated-operations/05-Database-Recovery.md
A	docs/automated-operations/06-Agent-Recovery.md
A	docs/automated-operations/07-Background-Job-Recovery.md
A	docs/automated-operations/08-Adaptive-Monitoring.md
A	docs/automated-operations/09-Maintenance-Runbook.md
A	docs/automated-operations/10-Automated-Testing.md
A	docs/automated-operations/11-Escalation-Policy.md
A	docs/automated-operations/12-Disaster-Recovery.md
A	docs/automated-operations/13-Operational-Readiness.md
A	frontend/src/components/incidents/RetryEmail.jsx
A	scripts/check-tracked.py
A	scripts/verify-release.mjs
A	scripts/verify-release.test.mjs
M	agent/candidates/1.1.1.patch
M	agent/candidates/check_recovery.py
M	backend/server.js
M	backend/src/config/db.js
M	backend/src/config/env.js
M	backend/src/jobs/alertEvaluationJob.js
M	backend/src/jobs/healthCheckJob.js
M	backend/src/jobs/notificationJob.js
M	backend/src/jobs/startJobs.js
M	backend/src/middleware/errorMiddleware.js
M	backend/src/middleware/requestContext.js
M	backend/src/models/Insights.js
M	backend/src/models/Notification.js
M	backend/src/routes/costs.js
M	backend/src/routes/deliveries.js
M	backend/src/routes/healthAnalysis.js
M	backend/src/routes/incidentRoutes.js
M	backend/src/services/agentRelease.js
M	backend/src/services/awsService.js
M	backend/src/services/costs.js
M	backend/src/services/delivery.js
M	backend/src/services/incidentService.js
M	backend/tests/integration/advanced.test.js
M	backend/tests/integration/reliability.test.js
M	frontend/src/components/dashboard/DashboardOverview.jsx
M	frontend/src/components/incidents/IncidentCard.jsx
M	frontend/src/hooks/useSocket.js
M	frontend/tests/onboarding.cjs
```
