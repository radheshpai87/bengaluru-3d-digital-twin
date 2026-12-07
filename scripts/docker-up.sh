#!/bin/sh
# Start Naksha and its database in Docker. Safe to run again after an update.
set -eu
cd "$(dirname "$0")/.."
if [ ! -f public/tiles/bengaluru.pmtiles ]; then
  echo "City data is missing. Build it first: ./scripts/pipeline/run.sh" >&2; exit 1
fi
if [ ! -f .env.docker ]; then
  umask 077
  printf 'DB_PASSWORD=%s\n' "$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')" > .env.docker
  echo "Created .env.docker with a new database password. Keep it: the saved data needs it."
fi
docker compose --env-file .env.docker up -d --build --wait
echo "Naksha is running at http://localhost:${PORT:-3000}"
