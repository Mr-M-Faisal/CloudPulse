# Verification record and acceptance checklist

Local Windows checkout based on 43b7e02, 18 December 2026. Node 24.21.0, Python 3.14.3, Git Bash, Chrome, disposable loopback MongoDB and temporary files under the checkout's .local-cache. The new provider calls used isolated fixtures. No live customer database, cloud account, deployment or Smart Safar host was used.

| Check | Baseline | Candidate |
| --- | --- | --- |
| Node tests with real isolated MongoDB | 11 passed | 23 passed, zero skipped |
| Python unit and installer checks | 11 passed | 14 passed |
| Release reconstruction and SHA-256 pins | 1.0.0 passed | 1.1.0 passed, original downloads checked |
| ESLint and production Next build | Passed | Passed, 16 pages generated |
| Production npm audit | No baseline comparison claimed | Zero known findings in either production dependency tree at check time |
| Chrome | No comparative measurement | 360 and 1280 pixels passed |
| HTTPS loopback | No comparative measurement | Passed, including expected HTTP 401 after revocation |
| Live Docker and systemd installation | Outside local baseline | Pending Linux runner |
| Live provider, staging and hosted Actions runs | Outside local baseline | Pending authorization |

## Regression rerun

The full local regression run on 18 December 2026 includes [a cross-module regression test](../backend/tests/integration/delivery-regression.test.js). A simulated Vercel response passed through the real Express routes, MongoDB queries, chart and incident services and notification worker with a local test sender. The test verified owner isolation, deployment markers, CPU, memory and endpoint latency comparisons, one opening notification across repeated syncs, one recovery notification, and preserved history after disconnecting. No real provider deployment or email was sent.

The separate Linux rollback fixture stopped before exercising the rollout because Git Bash lacks flock. Rerun deploy/tests/rollback.sh on a Linux host with flock. Docker Desktop was stopped, so container smoke and real systemd checks remain open. The Windows checks used isolated data and passed.

## Coverage

- Existing account and server isolation, enrollment expiry and reuse protection, staged replacement, legacy payload, revocation, history, authenticated Socket.IO updates, offline recovery, endpoint validation, incident lifecycle, local SMTP, optional CloudWatch, deployment configuration and proxy behavior.
- Docker mocks cover absent socket, disabled helper, denied and stopped daemon, timeouts, invalid IDs, oversized inventory, running, exited, unhealthy, missing health and limits, allowlisting, recreated IDs and counter resets. HTTP tests cover bad credentials and numbers, owner isolation, duplicate/older snapshots, ingestion, history, watched disappearance and recovery. Actual host overhead and helper privileges need measurement.
- AWS mocks cover disabled setup, mismatched accounts, wrong or unenforced external IDs, STS, Cost Explorer pagination, month and year boundaries, currency mismatch, forecasts, empty data, EC2 resource filtering, throttling, cache preservation, cooldown, budget escalation, deduplication and disconnect.
- Delivery tests cover encrypted storage, replacement, context binding, GitHub discovery, repository mismatch, signature and replay, out-of-order updates, provider authorization and rate errors, status mapping, AWS SDK reads, failures, recovery, owner isolation and before/after arithmetic. Browser-only fixtures exercise filtering, run details, pagination and AWS account form validation.
- Health tests exercise thresholds, scores, coverage, stale and missing data, disabled or unhealthy containers, spikes, sustained load, capacity growth, cleanup, changing capacity, zeros, actual Mongo aggregation and acknowledgement isolation.
- Chrome exercised registration, optional hostname, issuance, copy, countdown, refresh, failed setup and retry, one real Python reading, connected panel collapse, chart window selection, reconnect, dashboard navigation, Docker detail, new pages, width overflow and revocation. Uncaught page errors were checked during navigation. This is not a complete accessibility, console, visual regression or all-provider form audit.

A Docker test initially omitted the Engine creation field. The fixture was corrected. One repeat browser run reached registration before startup completed. Waiting for /api/v1/health fixed the local harness rerun. No unresolved failures in the final executed checks. The stopped Docker Desktop daemon prevented a live container test.

## Reproduce locally

Use a dedicated disposable local MongoDB instance on the chosen port. Never substitute a preview or production URI. Prepare dependencies using the project README. From the repository root in one Windows PowerShell process run the following. Check each command's exit status before continuing.

```powershell
./scripts/Use-TestCache.ps1
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:28457'
$env:TEST_BASH = 'C:\Program Files\Git\bin\bash.exe'
npm.cmd --prefix backend test
Push-Location agent
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
python package_release.py --check
Pop-Location
& $env:TEST_BASH -n agent/docker-monitor.sh
$env:CLOUDPULSE_API_URL = 'http://127.0.0.1:18503/api/v1'
$env:NEXT_PUBLIC_SOCKET_URL = 'http://127.0.0.1:18503'
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
npm.cmd --prefix backend audit --omit=dev --audit-level=high
npm.cmd --prefix frontend audit --omit=dev --audit-level=high
```

For the Chrome test start a fresh development API on 18503 with an isolated database, random JWT secret, FRONTEND_URL=http://127.0.0.1:18303 and PUBLIC_API_URL=https://localhost:18503/api/v1. This test parses the local command without fetching it. Leave cloud integrations unset. Start the built Next app on 18303 with the same build URLs. Wait for readiness. Set TEST_PYTHON, CHROME_PATH and PLAYWRIGHT_CORE to the test interpreter, Chrome executable and Playwright Core module. Run `node frontend/tests/onboarding.cjs`. Use the cache script in each Windows process. For the separate HTTPS test use backend/scripts/agent-loopback.mjs with a dedicated loopback certificate and the variables from the agent-release workflow. Never disable certificate validation.

## Live acceptance still required

1. After approval, run the repository CI and manual Ubuntu verification workflow on a reviewed revision. Confirm the real systemd install, Docker timer and sanitized inventory on disposable hosts. Separately verify restart, recovery, resource use, supported Linux distributions and ARM64. On a disposable test host only, exercise stopped, recreated, paused, unhealthy and resource-limited test workloads. Check for duplicate alerts and continued host samples during helper failure.
2. On isolated staging, test unauthorized access with two accounts, login/logout, cookies, expired sessions, keyboard navigation and console, all chart series, cold starts, recovery and mail delivery to a test inbox. Compare Atlas query plans and resource use with intended scale.
3. Only with permission, validate IAM policies and the cost shown in AWS, then provider scopes, read-only discovery, signed delivery, rate limits, credential expiration, revocation and timestamps. Compare dashboard figures to each console. Confirm harmless failure and recovery using test projects. No production deployment needs to be triggered for monitoring tests.
4. Check actual before and after windows with known completed deployments, missing samples and overlapping runs. Verify disk estimates after enough stable days.

## Smart Safar EC2 canary after approval

1. Open the existing Smart Safar server in CloudPulse. Record its ID, history, current version and latest timestamp. Check its existing site and API monitors separately. Confirm the intended EC2 instance and region in the AWS console. For Elastic Beanstalk, check the current backing instance and replacement policy. An environment ID alone cannot identify the host. An instance replacement can remove manually installed software.
2. Leave the current agent running through the CloudPulse backend rollout. Confirm old host samples and history still arrive. Check Infrastructure Health after sufficient coverage. Stop if the ID, hostname or intended host differs.
3. After release approval and staging validation, use EC2 → Instances → Connect → Session Manager if already authorized, or the existing administrative channel. Follow [managed upgrade](Agent-Upgrade-Guide.md) during an approved window on the same registration. Do not paste enrollment secrets in chat or logs. Confirm fresh live readings and retained charts.
4. Only if Docker is already present and approved, follow [Docker monitoring](Docker-Monitoring.md). Compare actual inventory and rates. Do not install Docker or disturb Smart Safar to provoke alerts. Use disposable staging for destructive scenarios.
5. Optionally link the actual delivery project and endpoint monitors. Compare the next normal release after three or more samples on each side. Cost access is separate and needs explicit charge approval. Check daily growth after five complete days. If problems arise disable the optional helper and follow the [recovery plan](Advanced-Features-Deployment.md).
