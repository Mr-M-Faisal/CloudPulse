# Regression and failure simulations

Windows, local Node 24, isolated MongoDB, headless Chrome, Python virtual environment. Run ./scripts/Use-TestCache.ps1 from repository root in the same PowerShell process before tests. Use only disposable loopback fixtures. Run npm test --prefix backend with TEST_MONGODB_URI, then node backend/scripts/local-restore.mjs. In agent run python -m unittest discover -s tests and python package_release.py --check. At root run node --test frontend/tests/workspace.test.mjs, node --test scripts/verify-release.test.mjs, frontend lint and production build. The operations workflow records the isolated browser environment and candidate commands.

**Before** 25 backend, 14 Python and 6 frontend tests passed. **After** 31 backend, 14 Python, 6 frontend and one release verifier test passed. Backend suite took 20.20 seconds on the final run versus 21.73 seconds at baseline. Suite durations are not availability measurements. Lint, optimized build, published hashes, shell syntax, candidate harness, tracked-file scan and local YAML parsing passed. Browser layout and auth fixtures passed. The first widget test timed out because the dashboard hides health by default. Enabling the widget through Customize fixed the fixture and the rerun passed.

## Scenario ledger

Times marked fixture are test execution durations with simulated time or injected responses. A dash means no separate recovery clock was captured or recovery was deliberately withheld. No test used live cloud credentials, external email or customer hosts.

ID | Preconditions and fault | Expected and observed | Time / attempts | Result and limitation
---|---|---|---|---
01 | Running API, isolated Mongo stopped and restarted | Refuse writes and reconnect. Health and protected endpoint returned 503, then health 200 | 0.52 s detection, 2.03 s from restart, one restart | PASS, local driver
02 | Same outage held over 48 s and startup failure injected | Escalate and bound startup. Manual intervention logged, fake boot stopped | Three intervals, three startup attempts | PASS, production hosting untested
03 | Chrome session open, stop and replace disposable API | Reconnect with same session and deliver new Python reading. Both succeeded | 7.702 s total, one restart and one fresh agent send | PASS, no unattended Linux daemon
04 | Close active browser socket | Reconnecting then Live, chart state loaded | Within 15 s wait, one forced loss | PASS, individual handshake count unmeasured
05 | Mock agent transport interruption | Reuse payload, honor delay and cancellation. Python tests passed | Up to three sends, mocked waits | PASS, no prolonged outage buffering
06 | Candidate Docker snapshot raises OSError | Core send continues. Two submissions observed | One failed snapshot, two core calls | PASS, deterministic worker
07 | CloudWatch fixture unavailable | Refuse calls during hold, permit successful probe | 90 s simulated hold, one admitted probe | PASS, simulated throttling
08 | AWS throttle with Retry-After | No early retry and other binding succeeds | 89.999 s blocked, 90 s eligible | PASS, SDK adapter mocked
09 | Local SMTP failure and temporary adapter exception | Queue, then accept exactly once per event. Permanent rejection stopped, owner retry accepted | Forced due time, one extra owner send | PASS, provider acceptance only
10 | Abandoned fifth mail claim | Finalize failed, release recovery. Only recovery sent | One sweep with expired claim | PASS, no real crash during SMTP
11 | Repeated server and timestamp | Duplicate acknowledged, heartbeat unchanged | Repeated submissions, no replay | PASS, isolated Mongo
12 | Two older elevated samples | No new threshold incident and unchanged server watermark | Two delayed inserts plus duplicates | PASS, controlled history
13 | Denied AWS access | Pause affected account, next automatic call rejected | One denial, zero further fetches | PASS, manual correction required
14 | CloudWatch cache aged past TTL | No stale hit. Fresh fetch attempted | 30.001 s simulated, one refresh | PASS, process-local
15 | Linux agent unexpectedly exits | Verify automatic systemd restart | — / none | NOT RUN, no disposable systemd host. Candidate unit inspected
16 | Three failed job runs | Escalation and subsequent successful verification observed | Three failures then one successful run | PASS, injected function
17 | Sparse or interrupted history | No unsupported recommendation. Valid sustained control produced one | 9.98 ms fixture, one evaluation per case | PASS, deterministic samples
18 | Abort dashboard health request | Other controls usable, manual retry succeeds | One abort and one retry | PASS, Chrome
19 | Concurrent job and outbox workers | One execution and one authorized send | Two concurrent invocations each | PASS, single process and Mongo claims
20 | No optional credentials | Startup, core UI and monitoring work | Two startup cycles | PASS, local development configuration
21 | Permanently unavailable process | Requires external detection | — / none | NOT RUN, hosting limitation documented
22 | Journal writer throws | Fixed fallback warning, no recursion, bounded keys | 5.97 ms fixture, one warning per failure | PASS, log retention external
23 | Deployment interruption and missing minutes | Suppress incomplete baseline, no invented observations | One restart and one gapped series | PARTIAL, no real rolling deployment or full history audit
24 | Repeated failures and concurrent probes | Stop after budget, cooldown, single probe | Five-failure policy fixture, two competing reads | PASS, mocked clock
25 | Current published agent assets | Verify hashes and original Python client through enrollment | One enrollment and live sample | PASS, Smart Safar untouched

## Automation

Existing path-aware suites remain. Operations regression always runs cross-component contracts for PRs. The verification job checks that workflow's dependencies. Weekly and manual runs include agent matrix and container jobs. Require a stable always-running gate only after observing it on GitHub. Keep the other applicable workflows green. This gate cannot attest unrelated workflow results. The tracked-file guard checks selected patterns in files up to 2 MB and environment filenames. It is not a historical secret audit.

Dependabot proposes weekly npm, pip, Actions and Docker changes. Review major versions individually, verify lockfiles and integrity pins, inspect advisories and reproduce failures before approval. Never rebuild or publish immutable agent archives automatically. Browser CI installs a pinned Playwright Core version in runner scratch space. No runtime library additions. The release verifier is a separate manually dispatched read-only workflow, never a scheduled keep-alive.
