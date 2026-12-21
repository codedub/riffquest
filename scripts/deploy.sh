#!/bin/sh
# Pull the latest code from GitHub, rebuild and restart RiffQuest, then check health.
# Run on the VPS from /opt/riffquest:  sh scripts/deploy.sh
set -eu
cd "$(dirname "$0")/.."
git pull --ff-only
docker compose up -d --build
echo "Waiting for health check..."
for i in $(seq 1 20); do
  if docker compose exec -T riffquest wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    echo "RiffQuest is up: $(docker compose exec -T riffquest wget -qO- http://127.0.0.1:3000/api/health)"
    docker image prune -f >/dev/null
    exit 0
  fi
  sleep 3
done
echo "Health check failed. Recent logs:" >&2
docker compose logs --tail 50 riffquest >&2
exit 1
