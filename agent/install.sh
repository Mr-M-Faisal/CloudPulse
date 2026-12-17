#!/usr/bin/env bash
set -euo pipefail

if [[ ${EUID} -ne 0 ]]; then
    printf '%s\n' 'Run the installer as root, for example sudo bash agent/install.sh.' >&2
    exit 1
fi

if [[ $(uname -s) != Linux ]] || ! command -v systemctl >/dev/null; then
    printf '%s\n' 'Installation requires Linux with systemd.' >&2
    exit 1
fi

source_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
app_dir=/opt/cloudpulse-agent
config_dir=/etc/cloudpulse-agent
env_file="$config_dir/agent.env"

if [[ -L $app_dir/current ]]; then
    echo "Managed agent detected. Use the replacement command from CloudPulse." >&2
    exit 1
fi

python_bin=python3
if ! python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
    python_bin=python3.11
fi
"$python_bin" -c 'import sys; sys.exit(sys.version_info < (3, 10))' || {
    printf '%s\n' 'Install Python 3.10+ with venv and pip. On Amazon Linux 2023 run sudo dnf install python3.11.' >&2
    exit 1
}

if (( $# != 0 )); then
    if (( $# != 3 )) || [[ $1 != --connect || ! $2 =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?/api/v1$ || ! $3 =~ ^[a-fA-F0-9]{24}$ ]]; then
        echo 'Usage: install.sh --connect https://your-api/api/v1 SERVER_ID' >&2
        exit 1
    fi
    if [[ -f $env_file ]] && grep -Eq '^AGENT_TOKEN=.+' "$env_file"; then
        echo "An agent is already configured. Review $env_file before changing its registration." >&2
        exit 1
    fi
fi

install -d -m 0755 "$app_dir" "$app_dir/collectors" "$app_dir/services"
install -m 0644 "$source_dir/agent.py" "$source_dir/config.py" "$source_dir/requirements.txt" "$app_dir/"
install -m 0644 "$source_dir"/collectors/*.py "$app_dir/collectors/"
install -m 0644 "$source_dir"/services/*.py "$app_dir/services/"
"$python_bin" -m venv "$app_dir/.venv"
"$app_dir/.venv/bin/python" -m pip install --disable-pip-version-check -r "$app_dir/requirements.txt"

install -d -m 0700 "$config_dir"
if [[ ! -e "$env_file" ]]; then
    install -m 0600 "$source_dir/.env.example" "$env_file"
fi

install -m 0644 "$source_dir/cloudpulse-agent.service" /etc/systemd/system/cloudpulse-agent.service
systemctl daemon-reload
if (( $# )); then
    read -rsp 'Paste the saved agent token and press Enter: ' token </dev/tty
    echo
    [[ $token =~ ^[A-Za-z0-9_-]{43}$ ]] || { echo 'Invalid token format.' >&2; exit 1; }
    pending=$(mktemp "$config_dir/.agent.env.XXXXXX")
    trap 'rm -f -- "$pending"' EXIT
    printf 'CLOUDPULSE_API_URL=%s\nSERVER_ID=%s\nAGENT_TOKEN=%s\n' "$2" "$3" "$token" > "$pending"
    "$app_dir/.venv/bin/python" "$app_dir/agent.py" --env-file "$pending" --once
    mv -- "$pending" "$env_file"
    systemctl enable cloudpulse-agent
    systemctl restart cloudpulse-agent
    echo 'Connected. Open Servers in CloudPulse to see live readings.'
    exit 0
fi
printf '%s\n' "Configure $env_file and then run sudo systemctl enable --now cloudpulse-agent."
