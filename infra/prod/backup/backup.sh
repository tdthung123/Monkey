#!/bin/bash
# Take a pgBackRest backup of the production database from the host (cron, see crontab.example).
#   backup.sh full | diff        (default: diff)
# The first run after a fresh install also creates the stanza. On success it pings
# BACKUP_HEARTBEAT_URL (optional, an uptime monitor "push"/heartbeat URL), so a backup that
# silently stops running raises an alert.
set -euo pipefail
cd "$(dirname "$0")/.."

TYPE="${1:-diff}"
[[ "$TYPE" == "full" || "$TYPE" == "diff" ]] || { echo "usage: $0 full|diff" >&2; exit 2; }
HEARTBEAT="$(grep -E '^BACKUP_HEARTBEAT_URL=' .env | cut -d= -f2- | sed 's/[[:space:]]*#.*$//' || true)"

pgbr() { docker compose exec -T -u postgres db pgbackrest --stanza=aikids "$@"; }

info_json="$(pgbr info --output=json || true)"
if ! grep -q '"status":{"code":0' <<<"$info_json"; then
  echo "==> Stanza missing or empty: running stanza-create"
  pgbr stanza-create || true
fi
pgbr check
pgbr --type="$TYPE" backup
pgbr info

if [[ -n "$HEARTBEAT" ]]; then
  curl -fsS -m 10 --retry 3 "$HEARTBEAT" >/dev/null
fi
