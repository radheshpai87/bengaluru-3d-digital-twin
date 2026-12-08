#!/bin/sh
# Tell Naksha 3D the public address people use, then restart it:  ./scripts/domain.sh naksha.example.com
# Needed for secure cookies, link previews, the sitemap and social sign-in.
set -eu
cd "$(dirname "$0")/.."
D=${1:-}; D=${D#https://}; D=${D%/}
case "$D" in ""|*[!A-Za-z0-9.-]*|.*|*.) echo "Give the address without https://, for example: $0 naksha.example.com" >&2; exit 1 ;; esac
[ -f .env.docker ] || { echo "Start it once first: ./scripts/docker-up.sh" >&2; exit 1; }
umask 077; { grep -v -E '^(APP_URL|TRUST_PROXY)=' .env.docker || true; } > .env.docker.new
printf 'APP_URL=https://%s\nTRUST_PROXY=1\n' "$D" >> .env.docker.new; mv .env.docker.new .env.docker
./scripts/docker-up.sh
