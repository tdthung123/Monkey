#!/bin/bash
# Deploy (or roll back to) one commit on this server. Called by .github/workflows/deploy.yml
# over SSH, or by hand:   infra/prod/deploy.sh <git-sha>
#
# Expects: this repository checked out on the server (e.g. /opt/aikids), infra/prod/.env
# filled in, and `docker login ghcr.io` done once with a read-only token.
# Migrations must stay backward compatible with the previous release so that rolling back
# the image (deploy.sh <previous-sha>) never needs a database restore.
set -euo pipefail
SHA="${1:?usage: deploy.sh <git-sha>}"
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "expected a full 40-character commit SHA" >&2; exit 2; }

cd "$(dirname "$0")/../.."
git fetch --quiet origin
git checkout --quiet --detach "$SHA"
cd infra/prod

previous="$(grep -E '^IMAGE_TAG=' .env | cut -d= -f2 | sed 's/[[:space:]]*#.*$//' || true)"
sed -i -E "s/^IMAGE_TAG=.*/IMAGE_TAG=$SHA/" .env
echo "==> Deploying $SHA (previous: ${previous:-none})"

docker compose pull --ignore-buildable
docker compose build db
# Migrate, apply DB privileges, collect static files, refuse a misconfigured server.
if ! docker compose run --rm release; then
  echo "Release step failed; the running version was not changed." >&2
  sed -i -E "s/^IMAGE_TAG=.*/IMAGE_TAG=${previous}/" .env
  exit 1
fi
docker compose up -d --remove-orphans

for _ in $(seq 1 30); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "$(docker compose ps -q backend)")"
  [[ "$status" == "healthy" ]] && break
  sleep 5
done
if [[ "$status" != "healthy" ]]; then
  echo "Backend is not healthy after deploy (status: $status)." >&2
  echo "Roll back with: infra/prod/deploy.sh ${previous}" >&2
  exit 1
fi
docker image prune -f >/dev/null
echo "==> $SHA is live"
