# Deployment monitoring

CloudPulse reads metadata. There are no controls for deploy, rollback, cancellation or repository writes. Provider access requires separate authorization. Use [GitHub](GitHub-Integration.md) or [Vercel, Render and AWS](Deployment-Provider-Integration.md) setup.

1. In Deployments expand **Connect a project**, choose a provider and discover projects. Select a project. GitHub also supports branch and workflow. Set an environment label and select up to five owned servers and five endpoints.
2. Configure failures in a row (1–10). Zero disables optional duration (minutes), minimum success rate (%) and post-deployment increase (%). Enable email only with working SMTP. Save. Review the connection's last sync or error and open a run. Edit links and thresholds in the project panel.
3. A job claims one due connection every 30 seconds with a 90-second lease. Normal cadence is 15 minutes plus backlog. Consecutive sync failures double the scheduled retry interval up to four hours. Signed GitHub deliveries request earlier reconciliation. Sync now allows a refresh after the cooldown. Polling resumes after Render wakes. API limits, provider restrictions, token expiry and cold starts can delay or prevent updates.
4. Discovery reads the first provider page, up to 100 projects and 100 GitHub workflows. Each sync requests up to 30 recent runs. Busy projects can miss intervening records. Runs expire after 90 days. Filter the current 200-run batch by provider, project, branch, environment, status or UTC dates. Use Older runs for earlier time ranges. Ties at the timestamp boundary may be skipped. Totals describe visible results.
5. Review completion, duration, commit metadata and provider links. Builds, pipelines and deployments are separate. Fields may be blank. No raw logs are stored. For failures inspect the authorized provider's dashboard. Commit messages can contain sensitive text, so enforce secret scanning at source even with best-effort redaction.
6. **Disconnect** removes the saved credential and project run history. Remove external hooks and revoke the provider token separately. Audit records and closed incidents have separate retention.

## Alerting and correlation

One open incident per project. The latest ten successful or failed runs drive consecutive failures, latest duration and success rate (minimum five). A qualifying subsequent success resolves the incident. Importing history can trigger an incident immediately. Cancellation and unknown outcomes are separate from failure.

Successful deployments mark linked host charts, up to 30 per chart window. Run details compare 5–60 minutes on each side of successful completion. CPU, memory and successful HTTP latency use arithmetic means with at least three readings on each side. A zero baseline has no percentage change. Review overlaps and sample counts. Build completion can precede release. A correlation cannot prove causation. Post-deployment alerts use a 15-minute comparison for the latest successful deployment and skip overlapping completions.

## Credential protection

Follow [Render setup](Advanced-Features-Deployment.md). Each service token and hook secret uses AES-256-GCM with its own random 96-bit nonce and authenticated owner, project and provider context. Secret fields are excluded from normal queries. Keep encryption keys outside Atlas and encrypted backups separate. Protect service logs, disable body tracing and use TLS.

To rotate, add INTEGRATIONS_KEY_2 with an independent 32-byte random hex value. Keep INTEGRATIONS_KEY_1, change INTEGRATIONS_KEY_VERSION to 2 and restart. Each owner uses **Replace credentials** on each project. Saving a verified token also re-encrypts an existing GitHub secret. Verify synchronization, review that no active encrypted field uses the previous version, then retire the old key subject to backup recovery policy. To recover a failed rotation restore both keys and the prior active version. Lost keys require replacing affected credentials and webhook secrets. Never reuse JWT_SECRET.
