# Staging, deployment and recovery

Review [test results](Advanced-Features-Testing.md) and [the delivery report](Advanced-Features-Report.md). This is a local candidate. Production promotion publishes executable agent downloads as part of the backend. Obtain authorization for source publication, release and deployment first.

## Architecture

- Browser → Vercel Next.js App Router → same-origin /api/v1 rewrite → Render Express → Atlas. The browser's authenticated Socket.IO session goes directly to Render.
- Linux host → outbound HTTPS → agent authentication → host samples and optional Docker inventory. No inbound agent port. Socket.IO continues to serve the existing live host dashboard.
- Render's existing scheduler → due database leases → provider reads → cached costs, delivery history and existing incident/email queue. GitHub sends a signed notification to Render. Health is computed on demand. No Redis, extra worker, cloud provisioner or paid AI service is required.

## Render environment

Use root **backend**, build **npm ci**, start **npm start**, Node 24, health path **/api/v1/health**. Keep the service's assigned port. Set the following only in the correct service environment. Replace origins and database for staging.

| Variable | Production value or rule |
| --- | --- |
| NODE_ENV | production |
| NODE_VERSION | 24 |
| PORT | Render assigned |
| MONGODB_URI | Existing private Atlas SRV URI with database name, verified TLS and restricted network access |
| JWT_SECRET | Preserve existing high-entropy value, at least 32 bytes |
| FRONTEND_URL | https://cloud-pulse-beta.vercel.app |
| TRUST_SINGLE_PROXY | true only for the reviewed single trusted proxy |
| PUBLIC_API_URL | https://cloudpulse-ewey.onrender.com/api/v1 for verified installation and displayed webhook URLs |
| AGENT_ENROLLMENT_TTL_SECONDS | 600 by default, 60–1800 |
| METRIC_RETENTION_DAYS | Preserve current value, default 30 |
| OFFLINE_AFTER_SECONDS / OFFLINE_EMAIL_ENABLED | Preserve current values, defaults 120 and false |
| SMTP_HOST / SMTP_PORT / SMTP_FROM | Optional existing mail host, port (default 587) and sender |
| SMTP_USER / SMTP_PASS / SMTP_SECURE | Optional matched credentials and transport setting |
| AWS_CLOUDWATCH_ENABLED / AWS_REGION / AWS_CLOUDWATCH_BINDINGS | Preserve existing optional CloudWatch settings, separate from costs |
| CONTAINER_RETENTION_DAYS | New, default 7, clamped to 1–30 for new samples |
| CLOUDPULSE_AWS_PRINCIPAL | New, omit until [IAM setup](AWS-IAM-Integration.md) is approved |
| AWS_COST_SYNC_INTERVAL_HOURS | New, default 24, clamped to 12–168 |
| AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_SESSION_TOKEN | AWS SDK source only if needed. Prefer federation. No customer access keys |
| INTEGRATIONS_KEY_VERSION | New, default 1 |
| INTEGRATIONS_KEY_1 | New, optional for normal monitoring, required for token providers. Generate 32 random bytes as 64 hex characters with a secure secret manager. Keep prior numbered keys for [rotation](CICD-Monitoring.md) |

Keep production secrets out of .env.example, frontend builds, source, screenshots and logs. On Windows local development use the existing local .env.example defaults only in private copies, loopback MongoDB and the D: test cache. No provider credentials are necessary to run the base application.

## Vercel environment

Root **frontend**, framework **Next.js**, build **npm run build**. No new variables. Rebuild after changing URLs.

| Variable | Production setting |
| --- | --- |
| CLOUDPULSE_API_URL | https://cloudpulse-ewey.onrender.com/api/v1 |
| NEXT_PUBLIC_API_URL | https://cloudpulse-ewey.onrender.com/api/v1 |
| NEXT_PUBLIC_SOCKET_URL | https://cloudpulse-ewey.onrender.com |

## Promotion checklist

1. Preserve the production revision, existing environment values, encryption key backups and Atlas recovery point. Verify restore procedures separately. Check storage and ensure the app database user can create the new collections and indexes. No data migration, drop, TTL change to previous records or registration reset is required.
2. Isolate staging with independent Atlas data, origins and secrets. Keep production automatic deployment paused during review. Run local checks then the authorized CI and manual release verification in [Agent Deployment](Agent-Deployment.md). Use fresh Vercel builds matched to the staging Render API.
3. Deploy staging backend first. Confirm readiness, indexes, one-command download hashes, tenant isolation, a 1.0.0 client, then the 1.1.0 canary. Deploy staging frontend and exercise the [test matrix](Advanced-Features-Testing.md). Leave external features disabled until their permissions and potential charges are approved.
4. After explicit release approval promote that exact revision to Render, verify health and ongoing host ingestion, then Vercel. Check sign-in, Socket.IO, registration, recent history, monitors, alert recovery and existing server IDs. Keep optional integrations off until separate acceptance. Follow [agent upgrade](Agent-Upgrade-Guide.md) for each chosen host.
5. Review scheduler errors, storage, rate limits and missed readings daily during rollout. Sleeping or restarting Render services can delay sampling, incidents, notifications and polling. A wake-up cannot reconstruct missed endpoint checks. No artificial keep-alive traffic is used. Reassess process-local limits before scaling horizontally.

## Rollback

Pause promotion and new onboarding. Cancel pending setup only on affected registrations. Disable the Docker helper first if needed. Stop provider reads by revoking affected provider grants or removing optional source configuration. Preserve encrypted data and recovery keys. Disconnect in the UI only when deletion of the indicated cache or history is intended. Restore the previously reviewed UI. Keep a backend compatible with every active agent. Before going back to strict 1.0.0 validation, downgrade upgraded clients through an approved replacement release or deploy a forward-compatible patch. Preserve history and indexes. Verify readiness, login, last seen timestamps, chart history and incident delivery after recovery.
