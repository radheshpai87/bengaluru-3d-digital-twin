#!/bin/sh
# Copy Naksha 3D to a server and start it there:  ./scripts/deploy.sh <ssh-host> [port] [folder]
# Run it again to update. It listens on the server's localhost only: point a tunnel or TLS proxy at that port to make it public.
# Accounts, the database password and the copilot key already on the server are kept.
set -eu
cd "$(dirname "$0")/.."
HOST=${1:?Usage: scripts/deploy.sh <ssh-host> [port] [folder]}; PORT=${2:-3012}; DIR=${3:-/opt/apps/naksha}
case "$PORT" in *[!0-9]*) echo "The port must be a number" >&2; exit 1 ;; esac
case "$DIR" in /*[!A-Za-z0-9/._-]*|[!/]*) echo "The folder must be a full path" >&2; exit 1 ;; esac
[ -f data/tiles/bengaluru.pmtiles ] || { echo "Build the map files first: ./scripts/pipeline/run.sh" >&2; exit 1; }
VERSION=$(git log -1 --format="%h_%cs"); git diff --quiet HEAD || VERSION="${VERSION}_changed"
ssh "$HOST" "mkdir -p '$DIR/data/tiles'"
L=$(mktemp); trap 'rm -f "$L"' EXIT; git ls-files -z > "$L"
rsync -az --from0 --files-from="$L" ./ "$HOST:$DIR/"
rsync -a --partial --delete --exclude '*.part' --info=progress2 data/tiles/ "$HOST:$DIR/data/tiles/"
ssh "$HOST" "cd '$DIR' && umask 077 && touch .env.docker && { grep -q '^DB_PASSWORD=' .env.docker || printf 'DB_PASSWORD=%s\n' \"\$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')\" >> .env.docker; } && { grep -q '^PORT=' .env.docker || echo 'PORT=$PORT' >> .env.docker; } && sed -i '/^VERSION=/d' .env.docker && echo 'VERSION=$VERSION' >> .env.docker && ./scripts/docker-up.sh"
