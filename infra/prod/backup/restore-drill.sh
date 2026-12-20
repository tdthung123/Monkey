#!/bin/bash
# Monthly restore drill (doc 09): restore the newest backup, or a point in time, into a
# throwaway container and print sanity checks. Production data and the live server are
# not touched; the restored copy is deleted at the end.
#   restore-drill.sh                          latest state
#   restore-drill.sh "2026-12-20 09:15:00+07" point in time
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose run --rm --no-deps -T -u postgres \
  -e RESTORE_DIR=/tmp/aikids-restore \
  --entrypoint bash db /backup/restore-check.sh "${1:-}"
