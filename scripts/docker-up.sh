#!/bin/sh
# Start Naksha 3D and its database in Docker. Safe to run again after an update.
set -eu
cd "$(dirname "$0")/.."
# Versions before accounts were required kept these where anyone could download them.
if [ -d public/tiles ] && [ ! -e data/tiles ]; then mkdir -p data && mv public/tiles data/tiles; fi
if [ ! -f data/tiles/bengaluru.pmtiles ]; then
  echo "City data is missing. Build it first: ./scripts/pipeline/run.sh" >&2; exit 1
fi
if [ ! -f .env.docker ]; then
  umask 077
  printf 'DB_PASSWORD=%s\n' "$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')" > .env.docker
  echo "Created .env.docker with a new database password. Keep it: the saved data needs it."
fi
docker compose --env-file .env.docker up -d --build --wait
P=$( { grep -s "^PORT=" .env.docker || true; } | tail -1 | cut -d= -f2); U=$( { grep -s "^APP_URL=" .env.docker || true; } | tail -1 | cut -d= -f2-)
echo "Naksha 3D is running at http://localhost:${P:-3000}${U:+, and people reach it at $U}"
