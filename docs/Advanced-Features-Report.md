# CloudPulse advanced monitoring delivery

Local review candidate · 18 December 2026 · Base commit 43b7e02

## 1–3. Executive summary and feature status

Four modules extend the current Next.js, Express, Atlas and Python system. Existing users keep their registrations, credential flow, historical samples and core dashboards. No production changes, billable queries, commits, pushes, release publication or deployment were performed. Local validation passed. Production readiness still depends on the following gates.

| Feature | Status | Evidence or gate |
| --- | --- | --- |
| Existing agent ingestion, session isolation, compact Manage Agent and UI navigation | Implemented and tested | Local MongoDB, Python, HTTP, HTTPS and Chrome |
| Infrastructure Health, explanations, acknowledgement and projection | Implemented with isolated tests | Deterministic fixtures, database aggregation and browser states. Projection is experimental |
| Docker telemetry, history, usage, watches and recovery | Implemented with isolated tests | Simulated Engine responses and real local ingestion |
| Linux privilege boundary and container observations | Awaiting live verification | Manual Ubuntu workflow and host canary |
| Agent 1.1.0 | Awaiting agent release | Local package and hashes verified |
| AWS billing, STS trust, budgets and optional regional evidence | Implemented but awaiting external credentials | SDK responses simulated, budget and cache logic tested locally |
| GitHub Actions, Vercel, Render, CodeBuild and CodePipeline | Implemented but awaiting external credentials | Provider adapters, normalized records and isolated UI tests |
| Webhook, credential protection, correlation and incidents | Implemented with isolated tests | Signed requests, encrypted storage, sample windows and incident recovery |
| Render, Vercel, Atlas and Smart Safar | Awaiting deployment | No production or remote CI actions taken |
| Hosted GitHub App authorization and automatic refresh | Incomplete | User-scoped tokens are supplied externally. Renewal is manual |

## 4. Audit and structure

The baseline review covered dashboard routes, session ownership, Express middleware, server records, staged enrollment, Python configuration, bundled release integrity, metric retention and rollups, Socket.IO, probe and offline jobs, incident deduplication, SMTP, optional CloudWatch bindings, Docker and deployment workflows. The original tree lacked these four modules. Adding optional numeric fields, independent inventories and owner-scoped provider records avoids rewriting existing metrics. The readiness endpoint remains separate. No baseline suite failed.

The agent gains a collector and optional local systemd helper. The Render root contains release assets, routers, services, models and the existing job scheduler. The Vercel root gains authenticated App Router pages and shared dashboard elements. Tests remain in each component. User cache settings, instructions and previous README changes were preserved.

## 5. Created files

- `agent/collectors/docker.py`
- `agent/docker-monitor.sh`
- `agent/tests/test_docker.py`
- `backend/src/models/Insights.js`
- `backend/src/release/1.0.0/agent.zip`
- `backend/src/release/1.0.0/install.sh`
- `backend/src/release/1.0.0/manifest.json`
- `backend/src/routes/costs.js`
- `backend/src/routes/deliveries.js`
- `backend/src/routes/docker.js`
- `backend/src/routes/features.js`
- `backend/src/routes/healthAnalysis.js`
- `backend/src/services/correlation.js`
- `backend/src/services/costs.js`
- `backend/src/services/delivery.js`
- `backend/src/services/health.js`
- `backend/tests/aws-adapters.test.js`
- `backend/tests/costs.test.js`
- `backend/tests/delivery.test.js`
- `backend/tests/docker.test.js`
- `backend/tests/health.test.js`
- `backend/tests/integration/advanced.test.js`
- `backend/tests/integration/delivery-regression.test.js`
- `docs/AWS-Cost-Monitoring.md`
- `docs/AWS-IAM-Integration.md`
- `docs/Advanced-Features-Deployment.md`
- `docs/Advanced-Features-Report.md`
- `docs/Advanced-Features-Testing.md`
- `docs/Agent-Upgrade-Guide.md`
- `docs/CICD-Monitoring.md`
- `docs/Deployment-Provider-Integration.md`
- `docs/Docker-Monitoring.md`
- `docs/GitHub-Integration.md`
- `docs/Infrastructure-Health.md`
- `docs/iam/broker.json`
- `docs/iam/costs.json`
- `docs/iam/delivery.json`
- `docs/iam/inventory.json`
- `docs/iam/trust.json`
- `frontend/src/app/(dashboard)/costs/page.js`
- `frontend/src/app/(dashboard)/deployments/[id]/page.js`
- `frontend/src/app/(dashboard)/deployments/page.js`
- `frontend/src/app/(dashboard)/docker/page.js`
- `frontend/src/app/(dashboard)/infrastructure-health/page.js`
- `frontend/src/components/insights/Shared.jsx`

## 6. Modified files

- `.gitattributes`
- `.github/workflows/agent-ci.yml`
- `README.md`
- `agent/VERSION`
- `agent/agent.py`
- `agent/package_release.py`
- `agent/services/api_client.py`
- `agent/uninstall.sh`
- `backend/.env.example`
- `backend/package-lock.json`
- `backend/package.json`
- `backend/scripts/systemd-smoke.mjs`
- `backend/server.js`
- `backend/src/app.js`
- `backend/src/jobs/startJobs.js`
- `backend/src/models/Incident.js`
- `backend/src/models/Metric.js`
- `backend/src/release/agent.zip`
- `backend/src/release/install.sh`
- `backend/src/release/manifest.json`
- `backend/src/routes/enrollmentRoutes.js`
- `backend/src/services/agentRelease.js`
- `backend/src/services/metricService.js`
- `backend/src/services/serverService.js`
- `backend/src/validators/metricValidator.js`
- `backend/tests/integration/enrollment.test.js`
- `docs/API-Documentation.md`
- `docs/Agent-Deployment.md`
- `frontend/src/app/(dashboard)/servers/[id]/page.js`
- `frontend/src/app/globals.css`
- `frontend/src/components/charts/MetricChart.jsx`
- `frontend/src/components/dashboard/MonitoringDashboard.jsx`
- `frontend/src/components/incidents/IncidentCard.jsx`
- `frontend/src/components/layout/Navbar.jsx`
- `frontend/src/components/servers/AgentSetup.jsx`
- `frontend/tests/onboarding.cjs`

## 7. Dependencies

Five direct backend AWS SDK v3 clients at ^3.1193.0 with lockfile pins. client-sts supplies restricted sessions and identity validation, client-cost-explorer supplies actuals and forecasts, client-ec2 provides optional inventory, client-codebuild and client-codepipeline retrieve delivery records. The existing CloudWatch client stays separate. No new frontend or Python runtime packages. Docker uses the standard library and Linux systemd. Local formatting tools stayed in the ignored test cache.

## 8. Storage model and indexes

| Model | Keys and lifetime |
| --- | --- |
| Inventory | Unique serverId and time, absolute expires TTL, default seven days. Embedded bounded rows use server/time and positional extraction by container ID |
| ContainerWatch | Unique serverId and name, persists until removed |
| CloudAccount | Unique owner and account, enabled and next for due work. One replaceable cache per connection |
| CostBudget | Owner and connection, monthly high-water mark |
| IntegrationAudit | Owner and creation time, 90-day TTL |
| DeliveryProject | Unique owner, provider, remote, workflow, branch and AWS account combination. Due-time index |
| DeliveryRun | Unique project and external run/attempt, owner and start, project and end, 90-day start TTL |
| HookReceipt | Unique project and delivery ID plus unique project and digest, seven-day TTL |
| HealthAcknowledgement | Unique owner and key, seven-day TTL |
| Metric and Incident | Optional disk byte counts and additional incident types. Existing indexes and retention preserved |

The API initializes registered models before listening. TTL cleanup is asynchronous. Scores and recommendations are derived rather than copied into a second historical collection.

## 9–14. API, environment and provider setup

- [API routes, validation, limits and authentication](API-Documentation.md#advanced-monitoring-routes)
- [Render and Vercel variable tables, architecture and rollout](Advanced-Features-Deployment.md). No new Vercel variables.
- [AWS IAM console process](AWS-IAM-Integration.md) with [trust](iam/trust.json), [broker](iam/broker.json), [billing](iam/costs.json), [EC2](iam/inventory.json) and [delivery](iam/delivery.json) templates. [Cost caching and budgets](AWS-Cost-Monitoring.md)
- [GitHub App user tokens and webhooks](GitHub-Integration.md), [Vercel, Render and AWS](Deployment-Provider-Integration.md), [project controls and key rotation](CICD-Monitoring.md)
- [Docker permission model](Docker-Monitoring.md) and [health formula](Infrastructure-Health.md)

## 15–16. Release and upgrades

1.1.0 is bundled locally. Installer SHA-256 `79a6a577933a74ab606178a3719fb99880285aafda18591945b202e397e48fbb`. Archive SHA-256 `08e09017117e2b21e674815dff44e70626af4a4b1ce9cf4384b9912dce6fe40b`. Original 1.0.0 assets retain their digests. The [upgrade guide](Agent-Upgrade-Guide.md) uses replacement enrollment on the same registration, with no automatic installation. Follow the [release gate](Agent-Deployment.md).

## 17–18. Tests and failures

[Detailed test evidence and reproduction](Advanced-Features-Testing.md). Baseline 11 Node and 11 Python tests. Final 23 Node and 14 Python passed, zero skips. ESLint, production build, Chrome, package check, isolated HTTPS lifecycle and both production dependency audits passed. A fixture omission and a local startup race were corrected during testing. Linux systemd, live Docker, externally hosted CI, real provider data and production resource usage remain unverified.

## 19. Security review

User routes require the existing session and ownership checks. The Docker endpoint requires an active agent matching the server. The raw GitHub hook verifies its own signature and can only request a provider refresh. Provider requests use fixed hosts, TLS and bounded payloads. Recoverable tokens use separate authenticated encryption keys. Credential changes have audit records. The AWS broker validates an incorrect external ID is denied and confirms the returned account before any reads. Never grant blanket AssumeRole. No API allows operating customer containers or changing cloud resources.

Residual risks include privileged code accessing a powerful local Docker socket, provider token scopes, potentially sensitive project metadata, manual rotation, host access and installation trust. The agent relies on trusted TLS distribution and reviewed hash pins. This review and npm audits do not establish absence of security defects. Review provider permissions, staging error handling, reverse proxy trust, key backups and Linux security policy before promotion.

## 20–21. Capacity and costs

Decimal estimates before compression, indexes, replicas, inventory envelope and other collections. These are planning assumptions and exclude storage already consumed.

| Workload | Assumption | Approximate retained payload |
| --- | --- | ---: |
| 1 server | 400 bytes per reading, every 30 seconds, 30 days | 34.56 MB |
| 10 servers | Same interval and retention | 345.6 MB |
| 10 containers | 500 bytes each every minute, seven days | 50.4 MB |
| 100 containers | Same interval and retention | 504 MB |

Real BSON sizes, optional fields and indexes vary. At 100 containers even the estimated payload alone can consume most of a small Atlas allocation. Review Atlas storage before enabling. Reduce future container retention or scope before adding more hosts. Never delete existing history to accommodate the module. Review query plans for time ranges. Inventory history reads embedded rows, health can aggregate seven days per host, and only five hosts are returned at once. No production load benchmark was performed.

Cost Explorer reads including pages and retries may be billed. Hosting uptime, egress, storage, build minutes, email and provider plan limits may add cost. No additional managed service is provisioned. Use [AWS pricing](https://aws.amazon.com/aws-cost-management/aws-cost-explorer/pricing/) before authorization.

## 22–26. Remaining decisions, deployment and rollback

1. Review the local changes and staging budget. Authorize publishing and CI separately. Keep the optional AWS and token integrations disabled until their grants, billing and credentials are approved.
2. Validate real systemd, Docker, external provider scopes, delivery events, notification delivery, storage and latency in isolation. Current project discovery and sync read bounded provider pages. Render sleep can delay background work. UI summaries cover the current page or batch. Full provider pagination, browser accessibility auditing and automatic GitHub token refresh remain future improvements.
3. Use the [deployment and rollback checklist](Advanced-Features-Deployment.md) for staging, backend-first promotion, frontend verification and compatible recovery. An older strict API can reject 1.1.0 telemetry. Retain a compatible ingestion path while upgrading or rolling back.
4. Follow the [Smart Safar EC2 canary](Advanced-Features-Testing.md#smart-safar-ec2-canary-after-approval) only after the release gate. Keep the existing server ID and monitoring history. Do not use the live application to create test incidents.
