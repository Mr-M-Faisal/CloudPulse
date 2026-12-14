#!/usr/bin/env bash
# Install on the monitored application's single-instance Beanstalk environment.
set -euo pipefail
umask 077
config=/opt/elasticbeanstalk/bin/get-config
secret=$("$config" environment -k CLOUDPULSE_AGENT_SECRET_ARN)
[[ "$secret" == arn:aws:secretsmanager:* ]] || { echo 'Missing CloudPulse agent secret ARN.' >&2; exit 1; }
region=$(cut -d: -f4 <<< "$secret")
command -v python3.11 >/dev/null || dnf install -y python3.11
install -d -m 0700 /etc/cloudpulse-agent
pending=$(mktemp /etc/cloudpulse-agent/.pending.XXXXXX)
trap 'rm -f -- "$pending"' EXIT
aws secretsmanager get-secret-value --region "$region" --secret-id "$secret" --query SecretString --output text |
    python3.11 -c '
import json, re, sys
values = json.load(sys.stdin)
for key, pattern in {
    "CLOUDPULSE_API_URL": r"https://[a-zA-Z0-9.-]+/api/v1",
    "SERVER_ID": r"[0-9a-fA-F]{24}",
    "AGENT_TOKEN": r"[a-zA-Z0-9_-]{43}",
}.items():
    if not re.fullmatch(pattern, values.get(key, "")):
        sys.exit("Invalid " + key)
    print(key + "=" + values[key])
' > "$pending"
bash cloudpulse-agent/install.sh
mv -f "$pending" /etc/cloudpulse-agent/agent.env
systemctl enable cloudpulse-agent
systemctl restart cloudpulse-agent
