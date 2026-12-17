# One-command agent delivery report

Candidate **1.0.0** · 17 December 2026 · Local implementation, awaiting host verification, publication and deployment.

## What changed

- Register with a name, optionally choose a provider or supply a hostname, and copy one command. A one-time flag containing only the new server ID opens the installer. Returning to the page reveals no previous code.
- The API verifies production release availability over HTTPS, authenticates the owner, limits requests, stores a 256-bit credential as a hash and consumes it atomically. Browser registration no longer supplies an agent key. Previously installed agents retain their bearer keys.
- The command passes the setup code through stdin to a privileged Bash bootstrap. It downloads to a private temporary directory and checks a pinned SHA-256 before executing. The bootstrap verifies the small ZIP, extracts only approved files, selects Python, checks wheel hashes, writes a root-only configuration, starts the DynamicUser service and waits for the delivery marker.
- Real authenticated telemetry activates the new credential. Socket.IO and status checks update the wizard, server information, charts and Last Seen. Active key replacement needs confirmation. Revocation and managed uninstall are separate operations.

## Structure and interfaces

| Area | Responsibility |
|---|---|
| frontend/src/app/(dashboard)/servers and frontend/src/components/servers | Registration modal, installation steps, terminal help and management |
| backend/src/routes, models, services | Owner authorization, credential lifecycle, verification and telemetry |
| backend/src/release | Reviewed manifest, versioned archive and installer bundled inside Render's root |
| agent | Canonical Python source, service template, reproducible builder and local removal |
| backend/scripts, agent/tests, frontend/tests, .github/workflows | Isolated test harnesses and release checks |
| deploy and docs | Gateway routing, deployment, support and rollback |

[API details](API-Documentation.md) cover POST and DELETE /servers/:id/enrollment, GET /servers/:id/installation-status, DELETE /servers/:id/agent, POST /agent/enroll and POST /agent/installation-status under /api/v1. Public downloads use /install.sh and /agent/releases/1.0.0/{install.sh,agent.zip}. POST /servers returns only the public server. POST /metrics remains compatible with existing samples.

[Database schema](Database-Schema.md) describes the separate enrollments TTL index, optional hostname, provider, installation fields, pending key hash and revoked state. Metrics accept an optional agentVersion. Existing records need no destructive migration. [Architecture](Agent-Architecture.md) explains ownership, races and failure recovery.

## Verification on Windows

| Check | Actual result |
|---|---|
| Backend on Node 24 with isolated MongoDB 8.0.17 | 11 passed, zero skipped. Includes simultaneous exchange, expiry, cancellation, replacement, revocation, owner isolation, rate limits, API responses, alerts, SMTP, telemetry and Socket.IO. |
| Agent and release suite | 11 passed. Includes collectors, retries, failure sanitization, shell syntax, manifest and deterministic packaging, archive rejection and simulated bootstrap branches. |
| Local TLS integration | Passed with a temporary trusted certificate. Checked both production-style HTTPS asset downloads, Python exchange, two real one-shot readings, offline detection with an advanced job clock, recovery, retained history and expected HTTP 401 after revocation. |
| Chrome with local Next production build and isolated API | Passed at 360px and desktop. Tested name-only hostname handling, provider, copy, countdown, simulated browser expiry, reload, failure, regeneration, live first reading, WebSocket disconnect and reconnect, range switch, history and revocation. |
| Frontend | ESLint and Next.js production build passed. |
| Packaging and configuration | SHA-256 check passed. Both x86_64 and ARM64 psutil wheels downloaded for hash pinning. All six workflow YAML files parsed locally. Git diff whitespace and representative ignore checks passed. |

No persistent system agent was installed. Production and preview databases were not used. Windows test commands used scripts/Use-TestCache.ps1 and local scratch under .local-cache. The local test executable came from a prior CloudPulse cache. The browser test uses an isolated session and test credentials.

### Reproduce the checks

- From the repository root on Windows run `./scripts/Use-TestCache.ps1` in each PowerShell session first. Set TEST_MONGODB_URI to a disposable local MongoDB URI and run `npm --prefix backend test`. Never use Atlas production data.
- In agent, use its Python environment with requirements installed and run `python -m unittest discover -s tests`, then `python package_release.py --check`. On Windows set TEST_BASH to Git Bash. The bootstrap probes simulate OS and package tools.
- Run `npm --prefix frontend run lint` and `npm --prefix frontend run build`. For the browser harness use local frontend 127.0.0.1 port 18303 and disposable development backend 127.0.0.1 port 18503. Set CLOUDPULSE_API_URL to http://127.0.0.1:18503/api/v1 and NEXT_PUBLIC_SOCKET_URL to http://127.0.0.1:18503 for the local build. Set FRONTEND_URL to http://127.0.0.1:18303 and PUBLIC_API_URL to https://localhost:18503/api/v1 for this development-only fixture. It tests the UI without executing a shell command. Set PLAYWRIGHT_CORE, CHROME_PATH and TEST_PYTHON to local test tools and run `node frontend/tests/onboarding.cjs` from the root.
- The manual workflow provisions loopback TLS and runs backend/scripts/agent-loopback.mjs and backend/scripts/systemd-smoke.mjs. The latter is restricted to disposable GitHub-hosted runners.

## Pending checks and rollout

No Linux distribution has been verified here. Docker Desktop was stopped and WSL had no standalone Linux distribution. Git Bash probes simulated Ubuntu 22.04/24.04, Debian 12, Amazon Linux 2023, missing Python, supported Python, unsupported OS, existing configuration, network interruption and checksum failure. Those checks cannot verify OS package repositories, sudo, user permissions, real systemd start/restart, reboot persistence, interrupted repair, replacement rollback or uninstall. No ARM64 machine, external cold start, live hosting, GitHub Actions run, Docker stack or AWS deployment was tested. No two-minute installation time is claimed.

Follow [the release and rollback guide](Agent-Deployment.md) for exact Render and Vercel values, GitHub workflow configuration, HTTPS verification and recovery. New settings are PUBLIC_API_URL and optional AGENT_ENROLLMENT_TTL_SECONDS. Gate production auto-deploy during verification. The release is bundled with the backend, so no separate GitHub Release or signing secret is required. Validate staging before publishing. After deployment follow the [EC2 guide](One-Command-Agent-Installation.md) and [troubleshooting guide](Agent-Troubleshooting.md).

The one-time command can remain in clipboard or terminal history. The release trust anchor is the reviewed HTTPS deployment, not a detached signature. One version is served at a time. A lost first-reading acknowledgement can require another replacement. Network or early prerequisite failures may appear only in the terminal. Existing manual agents require explicit migration. Revocation does not stop a local process. No production changes, pushes or releases were performed.

## Created files (24)

```text
.github/workflows/agent-release.yml
agent/VERSION
agent/enroll.py
agent/linux.lock
agent/package_release.py
agent/tests/test_bootstrap.py
agent/tests/test_release.py
agent/uninstall.sh
backend/scripts/agent-loopback.mjs
backend/scripts/systemd-smoke.mjs
backend/src/models/Enrollment.js
backend/src/release/agent.zip
backend/src/release/install.sh
backend/src/release/manifest.json
backend/src/routes/enrollmentRoutes.js
backend/src/services/agentRelease.js
backend/tests/integration/enrollment.test.js
docs/Agent-Architecture.md
docs/Agent-Delivery-Report.md
docs/Agent-Deployment.md
docs/Agent-Troubleshooting.md
docs/One-Command-Agent-Installation.md
frontend/src/components/servers/InstallationHelp.jsx
frontend/tests/onboarding.cjs
```

## Modified files (39)

```text
.gitattributes
.github/workflows/agent-ci.yml
.github/workflows/backend-ci.yml
.github/workflows/container-ci.yml
.github/workflows/frontend-ci.yml
README.md
agent/README.md
agent/agent.py
agent/config.py
agent/install.sh
agent/services/api_client.py
backend/.env.example
backend/scripts/container-smoke.mjs
backend/server.js
backend/src/app.js
backend/src/config/env.js
backend/src/middleware/agentAuthMiddleware.js
backend/src/models/Metric.js
backend/src/models/Server.js
backend/src/routes/serverRoutes.js
backend/src/services/metricService.js
backend/src/services/serverService.js
backend/src/validators/metricValidator.js
backend/src/validators/serverValidator.js
backend/tests/integration/identity.test.js
backend/tests/integration/metrics.test.js
backend/tests/integration/reliability.test.js
deploy/Caddyfile
deploy/compose.yml
docs/API-Documentation.md
docs/AWS-Deployment.md
docs/Architecture.md
docs/Database-Schema.md
frontend/src/app/(dashboard)/servers/[id]/page.js
frontend/src/app/(dashboard)/servers/page.js
frontend/src/components/servers/AddServerForm.jsx
frontend/src/components/servers/AgentSetup.jsx
frontend/src/components/servers/ServerStatus.jsx
frontend/src/services/serverService.js
```

The inventory excludes unrelated pre-existing workspace changes to cache settings, local instruction files and the test-cache helper. Existing README cache guidance was preserved.
