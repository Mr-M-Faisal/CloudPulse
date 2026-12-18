#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 ]] || exit 1
unit=/etc/systemd/system/cloudpulse-docker
override=/etc/systemd/system/cloudpulse-agent.service.d
if [[ ${1:-} == disable ]]; then
    systemctl disable --now cloudpulse-docker.timer
    systemctl stop cloudpulse-docker.service
    rm -f "$unit.timer" "$unit.service" "$override/docker-stats.conf" /run/cloudpulse-stats/containers.json
elif [[ ${1:-} == enable ]]; then
    [[ -f /opt/cloudpulse-agent/current/.managed ]] || exit 1
    getent group cloudpulse-stats >/dev/null || groupadd --system cloudpulse-stats
    mkdir -p "$override"
    printf '%s\n' '[Service]' 'SupplementaryGroups=cloudpulse-stats' > "$override/docker-stats.conf"
    cat > "$unit.service" <<'UNIT'
[Unit]
Description=Write limited local container statistics
[Service]
Type=oneshot
Group=cloudpulse-stats
RuntimeDirectory=cloudpulse-stats
RuntimeDirectoryMode=0750
RuntimeDirectoryPreserve=yes
UMask=0027
ExecStart=/opt/cloudpulse-agent/current/.venv/bin/python -I -B /opt/cloudpulse-agent/current/collectors/docker.py
TimeoutStartSec=22
NoNewPrivileges=yes
CapabilityBoundingSet=
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
RestrictAddressFamilies=AF_UNIX
UNIT
    cat > "$unit.timer" <<'UNIT'
[Timer]
OnBootSec=15
OnUnitActiveSec=60
AccuracySec=2
[Install]
WantedBy=timers.target
UNIT
    systemctl daemon-reload
    systemctl enable --now cloudpulse-docker.timer
else
    echo "Specify enable or disable"; exit 1
fi
systemctl daemon-reload
systemctl restart cloudpulse-agent
