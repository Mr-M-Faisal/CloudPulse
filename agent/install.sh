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

python3 -c 'import sys; sys.exit(sys.version_info < (3, 10))' || {
    printf '%s\n' 'Install Python 3.10 or newer with venv and pip.' >&2
    exit 1
}

install -d -m 0755 "$app_dir" "$app_dir/collectors" "$app_dir/services"
install -m 0644 "$source_dir/agent.py" "$source_dir/config.py" "$source_dir/requirements.txt" "$app_dir/"
install -m 0644 "$source_dir"/collectors/*.py "$app_dir/collectors/"
install -m 0644 "$source_dir"/services/*.py "$app_dir/services/"
python3 -m venv "$app_dir/.venv"
"$app_dir/.venv/bin/python" -m pip install --disable-pip-version-check -r "$app_dir/requirements.txt"

install -d -m 0700 "$config_dir"
if [[ ! -e "$env_file" ]]; then
    install -m 0600 "$source_dir/.env.example" "$env_file"
fi

install -m 0644 "$source_dir/cloudpulse-agent.service" /etc/systemd/system/cloudpulse-agent.service
systemctl daemon-reload
printf '%s\n' "Configure $env_file and then run sudo systemctl enable --now cloudpulse-agent."
