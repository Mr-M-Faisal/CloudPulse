# Monitoring agent recovery

Existing 1.1.0 installations remain supported. The current agent submits the same payload up to three times for transient errors. An invalid credential stops submission. No unbounded local queue, replacement credential or self-installation. A lost interval remains missing. Docker runs separately with one pending worker.

Only the isolated 1.1.1 candidate adds randomized send delays, collection retry after a filesystem or value error and a systemd limit of five starts in 300 seconds. RestartSec stays ten seconds. Exit codes 2 and 3 remain excluded from automatic restart. The service file limit applies only when that unit is installed. No Smart Safar changes.

Apply agent/candidates/1.1.1.patch in a disposable checkout. Run the candidate check with the patched agent directory, then build and verify there. See [prior release safeguards](../production-hardening/12-Rollback-Procedure.md). Before publishing, test the final installed unit with systemctl cat, crash recovery and reboot on disposable Linux. Confirm two new readings and that the prior credential still works. Inspect journalctl for the agent only, never share its environment file. Correct permissions or clock drift. Use authorized reenrollment for revoked credentials. Stop the agent service to disable its own recovery only with host approval. Never restart customer workloads.
