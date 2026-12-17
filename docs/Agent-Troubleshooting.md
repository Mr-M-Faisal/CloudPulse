# Troubleshoot the monitoring agent

| Symptom | What to do |
|---|---|
| Installation unavailable | Confirm PUBLIC_API_URL, the health check, and both release URLs. Production fails closed if either download differs from the bundled bytes. |
| Code expired, lost or used | Open the same server and generate a new command. Never register a duplicate just to retry. |
| Waiting for installation | Read the terminal. A missing prerequisite or interrupted network may prevent any failure report. Confirm the command ran on the target host. |
| Waiting for first reading | Check systemd, time synchronization, DNS and outbound HTTPS. A sleeping API can delay delivery. Wait for automatic retries. |
| Verification failed | Stop. Check the release manifest and deployment. Never bypass TLS or hashes. |
| Permission or unsupported host | Use a supported candidate image with systemd and sudo access. A container shell or CloudShell is usually the wrong target. |
| Existing installation | Confirm the registration. Use the explicit replacement action for the same host and API. A manual installation needs separate migration. |
| Offline | Inspect service logs and egress. Verify the backend scheduler is running and review the configured offline window. |
| Empty charts | Check Last seen, the server clock and time range. Network charts need two intervals. |

## Check the service

```sh
sudo systemctl status cloudpulse-agent
sudo journalctl -u cloudpulse-agent -n 30 --no-pager
sudo systemctl restart cloudpulse-agent
```

Do not paste credentials, environment files or complete terminal transcripts into support requests. The installer uses a lock and removes temporary files on normal errors. Power loss or SIGKILL can leave staged files. Inspect the service, active symlink and configuration before retrying. Never delete unfamiliar directories.

## Repair or remove

- **Cancel Setup** invalidates pending access and keeps the server registration.
- **Generate replacement setup command** requires confirmation. Keep the old machine running until the new one reports. If the new reading was accepted but its response was lost, the previous key may already be retired. Use a fresh replacement command.
- **Revoke agent access** stops authentication for the registration. This does not remove files. To reconnect, issue a new command from the same server.
- **Uninstall** from the monitored host with `sudo bash /opt/cloudpulse-agent/current/uninstall.sh --confirm`. This stops and disables the managed unit, removes its root-only configuration and current managed release, and leaves shared Python packages alone. Unlinking files cannot guarantee physical erasure on snapshots or SSDs. Revoke separately.
- **Remove server** removes the registration and its alert rules. Historical metrics are no longer accessible from that server page. Normal retention still applies. Setup, replacement, revocation and uninstall do not delete historical readings.

For a legacy manual or Beanstalk installation, keep the existing agent if it works. For migration, first test a separate machine or securely back up the unit and configuration. Stop and disable the old service, move its owned files out of the managed paths and use an explicit replacement command. Never run two services under one registration.
