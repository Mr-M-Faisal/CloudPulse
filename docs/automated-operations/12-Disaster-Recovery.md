# Disaster recovery and promotion

Follow the [existing backup plan](../production-hardening/07-Backup-and-Recovery.md) and [rollback procedure](../production-hardening/12-Rollback-Procedure.md). An outage does not authorize automated restoration or deployment.

1. Record the last working Render and Vercel deployment IDs, source SHA, agent hashes and secret versions. Verify Atlas backups and recovery access. Complete the applicable CI and staging checks. Obtain human approval.
2. Keep Render on Node 24, root backend, npm ci, npm start and /api/v1/health. Use one scheduler. Keep Vercel on Next.js, root frontend and npm run build. Keep Atlas TLS and existing URL, proxy, cookie and integration configuration. Review optional diagnostics thresholds.
3. Deploy the compatible backend first, then the frontend. From main, manually dispatch Verify deployed CloudPulse with both deployment identifiers. It reads the fixed public origins only. It checks direct and forwarded health, HTML, installer and archive against the checked-in hashes. Four attempts per resource maximum, up to 90 seconds each in total. Deployment identifiers label the run and do not prove which SHA the host serves. Check provider dashboards separately.
4. On failure keep the evidence, alert the responsible maintainer and stop further promotion. With explicit approval restore prior frontend and backend deployments and matching configuration. Do not drop the new optional fields or rewrite data. Recheck health, owner sessions, live delivery and pending notifications. Older code may ignore circuit flags. Review paused syncs before rollback.
5. If data is suspect, preserve the source, restore separately and reconcile verified differences. The agent candidate is not deployed. No host upgrade or reinstall is required.
