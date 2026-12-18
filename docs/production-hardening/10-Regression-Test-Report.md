# Local regression record

Windows, 18 December 2026. Run ./scripts/Use-TestCache.ps1 at repository root in the same PowerShell process as each suite. Use an isolated loopback MongoDB, never a shared URI. The benchmark requires mongodb://127.0.0.1:28457. No changes to the preview database.

Area | Baseline | Final evidence
---|---|---
Backend | 23 passed | 25 passed, zero failures or skips. npm --prefix backend test with TEST_MONGODB_URI. Includes registration, owner isolation, agent enrollment and rotation, history, Socket.IO, incidents, fake SMTP, provider fixtures, deployment configuration and health calculations.
Agent | 14 passed | 14 passed via unittest discovery in agent. Bash syntax checks passed for installer and Beanstalk script. package_release.py --check matched 1.1.0. Separate 1.1.1 build and mocked recovery passed. No installation or publication.
Frontend | 5 passed | 6 passed via node --test frontend/tests/workspace.test.mjs. Lint, optimized Next build and placeholder Amplify URL check passed. Node reported module syntax detection for metricSeries.js.
Browser | Fresh verification on branch | Headless Chrome onboarding, one-shot Python telemetry, reconnection, settings isolation, keyboard focus, themes, customization, navigation, charts, CSV, responsive layout and sign-out passed. Widths 320–2560 px across twelve sizes. No reported axe findings, overflow or console errors in the redesign run. Onboarding and reconnect repeated after retry cap.
Failure handling | Added coverage | Malformed, oversized and unsupported bodies returned 400, 413 and 415. Slow fake probe timed out then recovered. Delayed and duplicate samples, expired notification lease, failed SMTP, account throttles, request redaction and drain passed.
Recovery | Additional local checks | Logical restore verified both owner views. Readiness changed with explicit database disconnect and reconnect. Local server started twice and closed MongoDB after repeated simulated process signals each time.
Performance | 558 posts | 558 successful posts, all measured HTTP operations successful. See [raw comparison](09-Performance-Benchmark.md).

An intermediate backend run failed an existing no-error-log assertion for enrollment. Expected 401 and 429 responses now use sampled warnings and the original assertion passes unchanged. The local supplementary browser fixture also checked session loss, invalid login, persistence and forced monitor fetch failure followed by Retry. A short four-search sample went from 15.13 to 15.12 MiB of JS heap. This cannot establish long-term memory safety.

Not verified here are full host reboot and systemd service behavior, prolonged resource consumption, actual shutdown deadline expiration, provider failover, overlapping multiple scheduler processes, full browser compatibility, all comparison permutations, all eight failed reconnect attempts in sequence, container builds, remote CI, real integration APIs and production configuration. No separate group deletion or PDF generator was found. Browser suites require local Chrome, Playwright and isolated fixtures. CI runs frontend utility tests and syntax checks for browser scripts, not the full Chrome flows.
