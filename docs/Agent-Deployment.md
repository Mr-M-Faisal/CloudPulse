# Deploy the one-command agent

## Release gate

This repository contains an unpublished candidate. The delivery mechanism is Render, with no public GitHub Release or external storage dependency. The runtime uses only backend/src/release. Review changes on a protected branch before publishing. A production push may trigger automatic deployments. For a preproduction review, isolate staging services and keep production auto-deploy paused until verification is complete.

1. From the root run `python agent/package_release.py --check`. For a new version, bump agent/VERSION, update Linux wheel hashes and requirements if needed, run `python agent/package_release.py --build` then check again. Review the exact archive allowlist, manifest and installer. Include the generated ZIP and manifest with the reviewed change. Never reuse an already published version for different bytes.
2. Run backend, frontend, container and agent CI. Agent CI reconstructs the ZIP from normalized text and checks both SHA-256 pins. After approval and merge, run **Actions → Verify agent release candidate → Run workflow → main**. It uses disposable GitHub Ubuntu runners, loopback TLS, isolated MongoDB and real systemd. It has read-only permissions and publishes nothing. Validate Debian 12, Amazon Linux 2023 and ARM separately on disposable machines. Check real reboot, interrupted repair and uninstall before advertising support.
3. Promote the same reviewed commit on Render and Vercel after testing. Release deployment is intentional through this commit. There is no signing key to provision. Authenticity relies on the trusted reviewed backend deployment and authenticated dashboard over TLS. The command pins both digests from that deployment. A compromised dashboard or release administrator could replace those pins. This is not independent offline signing.
4. New commands use 1.1.0. The original pinned 1.0.0 downloads remain available for older commands. See the [upgrade guide](Agent-Upgrade-Guide.md). Existing running agents do not auto-upgrade. Regenerate outstanding commands after a release change.

## Render backend

Keep root **backend**, Node **24**, build **npm ci**, start **npm start** and health **/api/v1/health**. Keep the Render-assigned PORT. Do not point production at the local test database.

```dotenv
NODE_ENV=production
NODE_VERSION=24
MONGODB_URI=mongodb+srv://<db-user>:<encoded-password>@<atlas-host>/cloudpulse?retryWrites=true&w=majority
JWT_SECRET=<keep-existing-high-entropy-secret-of-at-least-32-bytes>
FRONTEND_URL=https://cloud-pulse-beta.vercel.app
TRUST_SINGLE_PROXY=true
PUBLIC_API_URL=https://cloudpulse-ewey.onrender.com/api/v1
AGENT_ENROLLMENT_TTL_SECONDS=600
```

Keep existing SMTP, retention and alert settings. Only PUBLIC_API_URL is new and necessary for issuance. The TTL defaults to 600 seconds, allowed range 60–1800. Use the existing Atlas account with database access and index creation permissions. Keep network access restricted to approved egress addresses. Rate limiting uses process memory and assumes a single Render instance behind its trusted proxy. Reassess proxy trust and use shared limits before scaling out.

Check https://cloudpulse-ewey.onrender.com/api/v1/health for a connected database. Verify both HTTPS files before onboarding, for example from a Bash shell at the checkout root.

```sh
set -eu
base=https://cloudpulse-ewey.onrender.com/agent/releases/1.1.0
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
for name in install.sh agent.zip; do
  curl -fsS "$base/$name" -o "$tmp/$name"
  cmp "$tmp/$name" "backend/src/release/$name"
done
```

## Vercel frontend

Use **frontend**, Next.js, **npm run build**. Set these values for production and rebuild. The browser uses the same-origin rewrite for cookies. Socket.IO connects directly to the Render origin.

```dotenv
CLOUDPULSE_API_URL=https://cloudpulse-ewey.onrender.com/api/v1
NEXT_PUBLIC_API_URL=https://cloudpulse-ewey.onrender.com/api/v1
NEXT_PUBLIC_SOCKET_URL=https://cloudpulse-ewey.onrender.com
```

Never put database, JWT or installer credentials in Vercel public variables. Deploy the backend before the frontend within the same maintenance window. Older registration screens expect a removed token field. Verify registration and the [EC2 acceptance checklist](One-Command-Agent-Installation.md) on staging before promoting. Use a separate staging database and matching staging URLs.

## Other deployments and rollback

Docker copies backend/src and Caddy forwards release paths. A local HTTP gateway does not provide a production HTTPS installer. For local container smoke tests only, use a disposable backend environment with PUBLIC_API_URL=https://localhost/api/v1 and a random JWT_SECRET. The smoke client exchanges the code locally without executing the command. Beanstalk bundles src via CodeBuild and GitHub Actions. Set PUBLIC_API_URL to that backend's public HTTPS API. Leave the existing Beanstalk proxy settings intact.

For rollback, pause new onboarding, remove PUBLIC_API_URL to block new issuance and cancel outstanding setup on affected registrations. Previously issued credentials may remain usable until canceled or expired. Keep the compatible ingestion API running. Restore a reviewed compatible frontend and backend together. The previous pre-enrollment version returns browser tokens and rejects the new optional agentVersion field. Do not roll back to it with managed agents active. Prefer a forward fix or a known compatible release. Keep Atlas, TTL indexes and metric collections intact. Confirm health, existing readings, history and alerts after recovery.
