# Docker monitoring on Linux

Host telemetry works independently. Upgrade a managed host using the [agent guide](Agent-Upgrade-Guide.md) first. Requires systemd, a root-owned local Docker Engine socket at /run/docker.sock and support for Engine API v1.44. Rootless, remote and Windows daemons are outside this release. Docker is never installed by CloudPulse.

## Enable on an approved test host

1. Confirm ordinary host samples arrive. Review the packaged docker-monitor.sh and collectors/docker.py with the host administrator.
2. Run `sudo bash /opt/cloudpulse-agent/current/docker-monitor.sh enable`. This installs a timer, service and a supplementary group drop-in, then restarts the monitoring agent. It leaves application containers untouched.
3. Check `systemctl status cloudpulse-docker.timer` and `sudo journalctl -u cloudpulse-docker.service -n 30` locally. Wait two or three minutes. Open Docker → select server → select a container. Compare the name, ID, state, limits and trends with local Docker observations.
4. Filter by state or name. Choose a history window. Configure alerts only for expected persistent workloads. A rule follows the exact name across recreation. Its CPU, memory limit percentage, cumulative restarts, missing, unhealthy or non-running state can open an incident. A clear full inventory resolves it. Cooldown suppresses repeated openings. Disable the rule for planned shutdowns.
5. To turn the helper off use `sudo bash /opt/cloudpulse-agent/current/docker-monitor.sh disable`. This removes the managed timer and service, snapshot and group override and restarts the agent. The system group can remain. Remove unwanted rules separately.

## Protection and interpretation

The Docker socket can confer root-equivalent control even through a read-only mount. The isolated systemd helper is trusted privileged code. Its fixed local GET requests read list, inspect and one-shot stats. The socket itself cannot enforce HTTP methods. The helper has no network address family beyond Unix sockets. Never add the regular agent to the docker group or publish a Docker TCP port. The helper discards environment, command, mounts and logs. It writes a root-owned mode 0640 snapshot under /run/cloudpulse-stats. Authorized viewers can see names and image references, so avoid secrets there.

Every minute the helper scans up to 100 containers with four threads. Slow responses may omit metrics. Partial inventories skip alert evaluation. Host reporting uses a separate delivery path. An inventory is limited to 128 KiB. CPU uses container and system counter deltas times online cores, so 100% represents one core. Rates need two matching starts and IDs within four minutes. Memory percentage requires a configured limit. Missing counters stay blank. History includes up to 360 buckets with the last sample per bucket. A recreated container starts a new series. Retention defaults to seven days.

If disabled, check version and timer. Missing or unavailable indicates socket path, daemon, timeout or API compatibility problems. For denied access, review root ownership, SELinux, service policy and snapshot group. Avoid relaxing global socket permissions. Partial inventories can occur during recreation or on busy hosts. Stale data requires checking both services and host time. The helper still requires a live Linux test before broad rollout.
