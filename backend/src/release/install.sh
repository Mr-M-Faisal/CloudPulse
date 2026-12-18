#!/usr/bin/env bash
set -euo pipefail
umask 077
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
die() { echo "$1" >&2; exit 1; }
[[ $EUID == 0 ]] || die "Administrator permission is required."
[[ $# == 5 && $1 =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?/api/v1$ &&
   $2 =~ ^[a-f0-9]{24}$ && $3 =~ ^[0-9]+\.[0-9]+\.[0-9]+$ &&
   $4 =~ ^[a-f0-9]{64}$ && ( $5 == fresh || $5 == replace ) ]] || die "Copy the entire installation command."
api=$1 id=$2 version=$3 digest=$4 mode=$5
read -r code && [[ $code =~ ^[a-zA-Z0-9_-]{43}$ ]] || die "Invalid setup code."
[[ $(uname -s) == Linux && -r /etc/os-release ]] || die "Linux is required."
. /etc/os-release
case "$ID:$VERSION_ID" in
    ubuntu:22.04|ubuntu:24.04|debian:12) manager=apt-get; py=python3 ;;
    amzn:2023) manager=dnf; py=python3.11 ;;
    *) die "Unsupported OS. Use Ubuntu 22.04/24.04, Debian 12 or Amazon Linux 2023." ;;
esac
case "$(uname -m)" in x86_64|aarch64|arm64) ;; *) die "Requires x86_64 or ARM64." ;; esac
[[ -d /run/systemd/system ]] || die "A running systemd host is required."
for tool in "$manager" systemctl flock curl sha256sum; do
    command -v "$tool" >/dev/null || die "Missing required tool: $tool"
done
exec 9>/run/cloudpulse-install.lock
flock -n 9 || die "Another installation is running."
app=/opt/cloudpulse-agent
conf=/etc/cloudpulse-agent
envfile=$conf/agent.env
unit=/etc/systemd/system/cloudpulse-agent.service
old=""
for path in "$app" "$conf" "$envfile" "$unit"; do
    [[ ! -L $path ]] || die "Unexpected symlink. Review existing installation."
done
[[ ! -e $app/current || -L $app/current ]] || die "Unexpected deployment directory. Review manually."
if [[ -e $envfile || -e $unit || -L $app/current ]]; then
    [[ $mode == replace ]] || die "CloudPulse Agent is already installed. Use Replace agent to repair it."
    old=$(readlink "$app/current") || die "Manual installation detected. Review the migration guide."
    [[ $old =~ ^release\.[a-zA-Z0-9]{8}$ && ! -L $app/$old && -f $app/$old/.managed ]] || die "Unknown installation."
    cmp -s "$unit" "$app/$old/managed.service" || die "Service changed. Review manually."
    grep -Fxq "SERVER_ID=$id" "$envfile" && grep -Fxq "CLOUDPULSE_API_URL=$api" "$envfile" ||
        die "This agent belongs to a different registration. Uninstall it explicitly first."
fi
for path in "$app" "$conf"; do
    if [[ -e $path ]]; then
        [[ -d $path && $(stat -c %u "$path") == 0 && -z $(find "$path" -maxdepth 0 -perm /022 -print) ]] ||
            die "Installation paths must be root-owned and protected."
    fi
done
echo "Downloading and verifying CloudPulse Agent $version…"
work=$(mktemp -d /tmp/cloudpulse-agent.XXXXXXXX)
stage="" changed=0 enrolled=0
cleanup() {
    result=$?
    trap - EXIT
    set +e
    if ((result != 0)); then
        if ((enrolled)); then
            "$py" -B "$stage/enroll.py" "$api" "$id" "$work/new.env" failed 2>/dev/null
        elif [[ -n ${code:-} ]]; then
            printf 'header = "Authorization: Bearer %s"\n' "$code" |
                curl -q -fsS --proto '=https' --max-time 10 -K - -H 'Content-Type: application/json' \
                -d "{\"serverId\":\"$id\",\"state\":\"failed\"}" "$api/agent/installation-status" -o /dev/null 2>/dev/null
        fi
        if ((changed)); then
            systemctl stop cloudpulse-agent
            if [[ -n $old ]]; then
                ln -sfn "$old" "$app/current"
                install -m 600 "$work/previous.env" "$envfile"
                install -m 644 "$app/$old/managed.service" "$unit"
                systemctl daemon-reload
                systemctl restart cloudpulse-agent
            else
                systemctl disable cloudpulse-agent
                rm -f -- "$app/current" "$unit" "$envfile"
                systemctl daemon-reload
            fi
        fi
        if [[ -n $stage ]]; then rm -rf -- "$stage"; fi
        echo "Installation interrupted. Check connectivity and generate a new command." >&2
    fi
    rm -rf -- "$work"
    exit "$result"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
curl -q -fsS --proto '=https' --retry 3 --connect-timeout 15 --max-time 100 --max-filesize 1048576 \
    "${api%/api/v1}/agent/releases/$version/agent.zip" -o "$work/agent.zip"
echo "$digest  $work/agent.zip" | sha256sum -c - || die "Release verification failed."
echo "Preparing Python…"
if ! "$py" -I -c 'import sys, venv, ensurepip; sys.exit(sys.version_info < (3,10))' 2>/dev/null; then
    if [[ $manager == apt-get ]]; then
        export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l
        apt-get -o Acquire::Retries=3 update
        apt-get -y --no-install-recommends install python3 python3-venv
    else
        dnf -y install python3.11 python3.11-pip
    fi
fi
"$py" -I -c 'import sys; sys.exit(sys.version_info < (3,10))' || die "Python 3.10 or newer is required."
install -d -m 755 "$app"
install -d -m 700 "$conf"
stage=$(mktemp -d "$app/release.XXXXXXXX")
"$py" -I - "$work/agent.zip" "$stage" "$version" <<'PY'
from pathlib import Path
import sys, zipfile
expected = set("""agent.py config.py enroll.py linux.lock cloudpulse-agent.service
collectors/__init__.py collectors/cpu.py collectors/disk.py collectors/memory.py
collectors/network.py collectors/system.py services/__init__.py services/api_client.py
collectors/docker.py docker-monitor.sh uninstall.sh VERSION""".split())
with zipfile.ZipFile(sys.argv[1]) as z:
    if len(z.infolist()) != len(expected) or set(z.namelist()) != expected:
        sys.exit("Unexpected archive members")
    if any(i.external_attr >> 16 != 0o100644 or i.file_size > 131072 for i in z.infolist()):
        sys.exit("Unexpected file type or size")
    if z.read("VERSION").decode().strip() != sys.argv[3]:
        sys.exit("Version mismatch")
    z.extractall(Path(sys.argv[2]))
PY
(
    umask 022
    "$py" -I -m venv "$stage/.venv"
    "$stage/.venv/bin/python" -I -m pip --isolated install --disable-pip-version-check --no-cache-dir \
        --only-binary=:all: --require-hashes --retries 3 -r "$stage/linux.lock"
)
sed -e 's|/opt/cloudpulse-agent|/opt/cloudpulse-agent/current|g' -e '/^DynamicUser=yes/a RuntimeDirectory=cloudpulse-agent' \
    "$stage/cloudpulse-agent.service" > "$stage/managed.service"
touch "$stage/.managed"
chmod -R a+rX "$stage"
echo "Connecting to CloudPulse…"
printf '%s\n' "$code" | "$py" -B "$stage/enroll.py" "$api" "$id" "$work/new.env" enroll
unset code
enrolled=1
if [[ -n $old ]]; then cp "$envfile" "$work/previous.env"; fi
changed=1
if [[ -n $old ]]; then systemctl stop cloudpulse-agent; fi
ln -sfn "${stage##*/}" "$app/current"
install -m 600 "$work/new.env" "$envfile"
install -m 644 "$stage/managed.service" "$unit"
systemctl daemon-reload
systemctl enable cloudpulse-agent
systemctl restart cloudpulse-agent
echo "Waiting for the first reading…"
for ((i=0; i<180; i++)); do
    if systemctl is-active --quiet cloudpulse-agent && [[ -f /run/cloudpulse-agent/delivered ]]; then
        trap - HUP INT TERM
        if [[ -n $old ]]; then rm -rf -- "$app/$old" || echo "Previous release directory retained."; fi
        echo "CloudPulse received a reading. Open your server dashboard."
        exit 0
    fi
    if systemctl is-failed --quiet cloudpulse-agent; then break; fi
    sleep 1
done
die "First reading not confirmed. Check journalctl -u cloudpulse-agent."
