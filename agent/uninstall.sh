#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 && $# == 1 && $1 == --confirm ]] || { echo "Run with sudo bash and --confirm"; exit 1; }
exec 9>/run/cloudpulse-install.lock
flock -n 9 || exit 1
cd /opt/cloudpulse-agent
target=$(readlink current)
[[ $target =~ ^release\.[a-zA-Z0-9]{8}$ && -f $target/.managed && ! -L $target ]]
unit=/etc/systemd/system/cloudpulse-agent.service
cmp -s "$unit" "$target/managed.service" || { echo "Service changed. Review manually."; exit 1; }
if [[ -f /etc/systemd/system/cloudpulse-docker.timer ]]; then bash current/docker-monitor.sh disable; fi
systemctl disable --now cloudpulse-agent
rm -f -- "$unit" /etc/cloudpulse-agent/agent.env current
rm -rf -- "$target"
systemctl daemon-reload
rmdir /etc/cloudpulse-agent /opt/cloudpulse-agent 2>/dev/null || true
echo "Agent removed. Revoke access in CloudPulse. Monitoring history is unchanged."
