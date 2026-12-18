# Release gates

Read-only scripts/verify-release.mjs succeeded against [Vercel](https://cloud-pulse-beta.vercel.app/) and [Render health](https://cloudpulse-ewey.onrender.com/api/v1/health). Frontend HTML, forwarded health, direct connected status and pinned 1.1.0 installer and archive digest passed. This cannot identify deployed commits, validate real login, prove Smart Safar is reporting or confirm rollout of this candidate.

## Before rollout

1. Obtain approval for a staging branch and verify its SHA. Use Node 24, Render root backend, npm ci, npm start, assigned PORT and /api/v1/health. Preserve NODE_ENV=production, exact HTTPS FRONTEND_URL origin without slash, PUBLIC_API_URL ending /api/v1, strong private JWT_SECRET and private MONGODB_URI. Check proxy trust against actual ingress. Retain encryption keys for existing integrations.
2. Use Vercel root frontend, npm run build. Set CLOUDPULSE_API_URL and NEXT_PUBLIC_API_URL to the HTTPS backend API including /api/v1. NEXT_PUBLIC_SOCKET_URL is the backend origin. Rebuild after public URL changes. Verify secure cookies on forwarded requests and signed socket reconnect on both sides of logout.
3. Confirm Atlas database name, TLS, restricted egress allowlist, least-privilege role, indexes, backup and isolated restore. Run only one scheduler instance until shared ownership is proven. Check memory thresholds against plan.
4. Rehearse installation on disposable systemd Linux including prerequisite errors, interrupted upgrade, permissions, restart limits, reboot, retained identity, removal and telemetry. Keep 1.1.0 pinned. A simulated 1.0.0 payload and Python once run demonstrate protocol compatibility only. Leave Smart Safar keys and services untouched. Confirm its version and last-seen trend through authorized read-only observation.
5. Validate optional mail, provider integrations and real TLS paths with staging credentials. Run repeated cold starts, write profiles and overnight soak. Correlate T1. Keep the previous releases ready.

No new environment variable, dependency, migration or bundled agent release required by QA. Existing AWS alternative remains separate. Beanstalk preflight expects PORT=5000 and its specific proxy settings. Use backend artifact root and the existing Amplify configuration. Local config tests do not prove a successful AWS deployment.

## GitHub

Require **Operations regression / verification** once its exact check name and successful PR run are confirmed. Its pull_request trigger is unfiltered. Contracts exercise MongoDB, backend, frontend, Python, release and browser recovery. Weekly and manual runs add agent and container jobs. Keep path-filtered jobs supplemental to avoid pending checks on unrelated changes. No branch protection edited. Verify workflow permissions and run manual full matrix before promotion. No remote Actions result for these local changes.

## Rollback

Stop promotion on data mismatch, sustained readiness failure, elevated errors or missing readings. Record versions and timings without secrets. Restore known-good Vercel and Render revisions with matching origins and keys, verify both health routes, login, history, sockets and agent freshness. Keep newer data intact. Only consider database restoration after separate authorization and an isolated restore comparison. See [deployment](../production-hardening/11-Deployment-Checklist.md), [rollback](../production-hardening/12-Rollback-Procedure.md) and [disaster recovery](../automated-operations/12-Disaster-Recovery.md).
