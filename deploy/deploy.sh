#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 4 ]]; then
    printf '%s\n' 'Usage: deploy.sh ROOT RELEASE_ID BACKEND_IMAGE FRONTEND_IMAGE' >&2
    exit 2
fi

root="$(cd -- "$1" && pwd -P)"
release_id="$2"
backend_image="$3"
frontend_image="$4"
image_pattern='^ghcr\.io/[a-z0-9._-]+/[a-z0-9._-]+@sha256:[a-f0-9]{64}$'

if [[ ! "$release_id" =~ ^[a-f0-9]{40}(-[0-9]+-[0-9]+)?$ ]] ||
   [[ ! "$backend_image" =~ $image_pattern || ! "$frontend_image" =~ $image_pattern ]]; then
    printf '%s\n' 'Expected a release ID and two digest-pinned GHCR images.' >&2
    exit 2
fi

umask 077
exec 9>"$root/deploy.lock"
flock -n 9 || { printf '%s\n' 'A CloudPulse deployment is already running.' >&2; exit 1; }

release="$root/releases/$release_id"
previous=""
if [[ -L "$root/current" ]]; then
    previous="$(realpath "$root/current")"
    if [[ "$previous" != "$root/releases/"* || ! -f "$previous/compose.yml" || ! -f "$previous/image.env" ]]; then
        printf '%s\n' 'The current CloudPulse release is invalid.' >&2
        exit 1
    fi
fi

if [[ ! -f "$release/compose.yml" || ! -f "$release/Caddyfile" ||
      ! -f "$root/site.env" || ! -f "$root/.env" ]]; then
    printf '%s\n' 'The uploaded release or host configuration is incomplete.' >&2
    exit 1
fi

if [[ "$release" == "$previous" ]]; then
    if ! cmp -s "$release/image.env" <(printf 'CLOUDPULSE_BACKEND_IMAGE=%s\nCLOUDPULSE_FRONTEND_IMAGE=%s\n' "$backend_image" "$frontend_image"); then
        printf '%s\n' 'The active release ID already points to different images.' >&2
        exit 1
    fi
    printf 'CloudPulse release %s is already active.\n' "$release_id"
    exit 0
fi

printf 'CLOUDPULSE_BACKEND_IMAGE=%s\nCLOUDPULSE_FRONTEND_IMAGE=%s\n' \
    "$backend_image" "$frontend_image" > "$release/image.env"
export CLOUDPULSE_BACKEND_ENV_FILE="$root/.env"

compose() {
    local directory="$1"
    shift
    docker compose --project-name cloudpulse-production \
        --env-file "$root/site.env" --env-file "$directory/image.env" \
        -f "$directory/compose.yml" "$@"
}

compose "$release" config --quiet
compose "$release" pull
if compose "$release" up -d --wait --wait-timeout 120 --remove-orphans &&
   ln -sfnT "$release" "$root/current"; then
    printf 'Deployed CloudPulse release %s.\n' "$release_id"
else
    if [[ -n "$previous" && "$previous" != "$release" ]]; then
        printf '%s\n' 'Health checks failed. Restoring the previous CloudPulse release.' >&2
        compose "$previous" up -d --wait --wait-timeout 120 --remove-orphans
    elif [[ -z "$previous" ]]; then
        compose "$release" stop
    fi
    exit 1
fi
