# CloudPulse production hardening decision

Branch maintenance/production-hardening from a27499e. Local review candidate. **Require PR review and green applicable CI before merge. Hold production promotion until the environment and recovery gates below pass.** No local release-blocking test failure remains. No production change or agent rollout performed.

Area | Assessment | Decision evidence
---|---|---
Backend and database | PARTIALLY VERIFIED | [Query work](02-Backend-Optimization.md) and [indexes](03-Database-Optimization.md) reduced command and scan counts. [Benchmark](09-Performance-Benchmark.md) shows mixed latency and no sustained capacity result.
Authentication and authorization | PASS | Local session, cross-account, agent rotation and socket ownership fixtures passed. [Security review](04-Security-Assessment.md) covers pending provider controls.
Data integrity | PARTIALLY VERIFIED | [Ordering and lease tests](05-Data-Integrity.md) passed. Interrupted multi-document writes still require reconciliation.
Agent | PARTIALLY VERIFIED | 1.1.0 unchanged. Collector failures can stop that version. Candidate waits one collection interval after filesystem or value errors, retaining one-shot failure codes. No disk buffering. Linux canary required before separate release.
Real-time and UI | PASS | One retry owner, jittered delay capped at 30 seconds, eight attempts then wait for online or visibility recovery or reload. Hidden tabs defer chart requests. Missing counters no longer imply zero. Local reconnect and browser checks passed.
Integrations | PARTIALLY VERIFIED | Fake providers, webhook and local mail passed. Real roles, quotas, SMTP and secrets require manual verification.
Stability and resources | PARTIALLY VERIFIED | Restart and short workload passed. No soak test or guaranteed uptime. [Capacity model](08-Capacity-Planning.md) is illustrative.
Maintainability and tests | PASS | [Regression report](10-Regression-Test-Report.md) records 45 automated tests plus smoke checks. No library or lockfile changes. Remote workflow runs NOT TESTED.
Recovery and hosting | REQUIRES EXTERNAL CONFIGURATION | [Restore rehearsal](07-Backup-and-Recovery.md) is limited. Verify Atlas backups, Render availability and Vercel forwarding. Do not scale out before addressing scheduler and socket ownership.

## Operational decision

[Initial audit](01-Initial-Audit.md) and [risk register](06-Risk-Register.md) distinguish observed defects from planning risks. No new required configuration keys, backfill, destructive migration or mandatory host upgrade. Check the additional Incident index and the two optional server and rule timestamps. The single backend remains an availability risk. Before deployment verify backup restoration, always-on capacity, provider configuration and staging latency. Use the [release checklist](11-Deployment-Checklist.md) and rehearse [rollback](12-Rollback-Procedure.md). Defer distributed workers and storage changes until justified by measurements.

## File inventory

A means added and M means modified relative to the baseline. Local cache output and pre-existing instruction files are excluded.

```text
A	agent/candidates/1.1.1.patch
A	agent/candidates/check_recovery.py
A	backend/scripts/local-benchmark.mjs
A	backend/scripts/local-restore.mjs
A	backend/src/middleware/requestContext.js
A	backend/tests/hardening.test.js
A	docs/production-hardening/01-Initial-Audit.md
A	docs/production-hardening/02-Backend-Optimization.md
A	docs/production-hardening/03-Database-Optimization.md
A	docs/production-hardening/04-Security-Assessment.md
A	docs/production-hardening/05-Data-Integrity.md
A	docs/production-hardening/06-Risk-Register.md
A	docs/production-hardening/07-Backup-and-Recovery.md
A	docs/production-hardening/08-Capacity-Planning.md
A	docs/production-hardening/09-Performance-Benchmark.md
A	docs/production-hardening/10-Regression-Test-Report.md
A	docs/production-hardening/11-Deployment-Checklist.md
A	docs/production-hardening/12-Rollback-Procedure.md
A	docs/production-hardening/13-Production-Readiness-Report.md
M	.github/workflows/frontend-ci.yml
M	backend/server.js
M	backend/src/app.js
M	backend/src/config/db.js
M	backend/src/controllers/metricController.js
M	backend/src/controllers/serverController.js
M	backend/src/jobs/alertEvaluationJob.js
M	backend/src/jobs/startJobs.js
M	backend/src/middleware/errorMiddleware.js
M	backend/src/middleware/rateLimitMiddleware.js
M	backend/src/models/AlertRule.js
M	backend/src/models/Incident.js
M	backend/src/models/Server.js
M	backend/src/routes/deliveries.js
M	backend/src/routes/docker.js
M	backend/src/routes/healthAnalysis.js
M	backend/src/routes/monitorRoutes.js
M	backend/src/routes/serverRoutes.js
M	backend/src/services/alertService.js
M	backend/src/services/metricService.js
M	backend/src/services/serverService.js
M	backend/tests/integration/reliability.test.js
M	frontend/next.config.mjs
M	frontend/src/hooks/useMetricChart.js
M	frontend/src/hooks/useSocket.js
M	frontend/src/lib/socket.js
M	frontend/src/utils/metricSeries.js
M	frontend/tests/workspace.test.mjs
```
