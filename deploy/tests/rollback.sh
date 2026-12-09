#!/usr/bin/env bash
set -euo pipefail

deploy_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
temp_root="$(cd -- "${TMPDIR:-/tmp}" && pwd -P)"
fixture="$(realpath "$(mktemp -d "$temp_root/cloudpulse-rollout.XXXXXXXX")")"
if [[ "$fixture" != "$temp_root"/cloudpulse-rollout.* ]]; then
    printf '%s\n' 'The deployment test fixture is outside the expected temporary directory.' >&2
    exit 1
fi
trap 'rm -rf -- "$fixture"' EXIT

root="$fixture/site"
first=1111111111111111111111111111111111111111
second=2222222222222222222222222222222222222222
backend="ghcr.io/example/cloudpulse-backend@sha256:$(printf 'a%.0s' {1..64})"
frontend="ghcr.io/example/cloudpulse-frontend@sha256:$(printf 'b%.0s' {1..64})"
mkdir -p "$fixture/bin" "$root/releases/$first" "$root/releases/$second"
touch "$root/.env" "$root/site.env"
for release in "$first" "$second"; do
    touch "$root/releases/$release/compose.yml" "$root/releases/$release/Caddyfile"
done

cat > "$fixture/bin/docker" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1" == compose ]]
shift
while [[ "$1" != "-f" ]]; do shift; done
release="$(basename "$(dirname "$2")")"
shift 2
printf '%s %s\n' "$release" "$1" >> "$CLOUDPULSE_TEST_LOG"
[[ "$release" != "${CLOUDPULSE_FAIL_RELEASE:-}" || "$1" != up ]]
MOCK
chmod +x "$fixture/bin/docker"
export PATH="$fixture/bin:$PATH"
export CLOUDPULSE_TEST_LOG="$fixture/docker.log"

bash "$deploy_dir/deploy.sh" "$root" "$first" "$backend" "$frontend"
[[ "$(realpath "$root/current")" == "$root/releases/$first" ]]

export CLOUDPULSE_FAIL_RELEASE="$second"
if bash "$deploy_dir/deploy.sh" "$root" "$second" "$backend" "$frontend"; then
    printf '%s\n' 'The failed deployment unexpectedly succeeded.' >&2
    exit 1
fi
[[ "$(realpath "$root/current")" == "$root/releases/$first" ]]
[[ "$(tail -1 "$CLOUDPULSE_TEST_LOG")" == "$first up" ]]
printf '%s\n' 'Verified healthy rollout and restoration of the previous release.'
