#!/bin/bash
# Restore the latest backup (or a point in time) into an empty data directory, start a
# temporary PostgreSQL on it, run sanity checks, then stop it. Never touches the live data.
#
#   restore-check.sh [TARGET_TIME]       TARGET_TIME like "2026-12-20 09:15:00+07"
#
# Runs as the postgres user wherever pgBackRest can read the repository: inside the db
# container via restore-drill.sh, or on any host with PostgreSQL + pgBackRest installed.
# Environment: PGBACKREST_* (repository + cipher), RESTORE_DIR (default /tmp/aikids-restore),
# RESTORE_PORT (default 5499), PGBACKREST_CONFIG (optional), STANZA (default aikids).
set -euo pipefail

TARGET="${1:-}"
STANZA="${STANZA:-aikids}"
RESTORE_DIR="${RESTORE_DIR:-/tmp/aikids-restore}"
RESTORE_PORT="${RESTORE_PORT:-5499}"
CONFIG_ARGS=()
[[ -n "${PGBACKREST_CONFIG:-}" ]] && CONFIG_ARGS=(--config="$PGBACKREST_CONFIG")

if [[ -e "$RESTORE_DIR" && -n "$(ls -A "$RESTORE_DIR" 2>/dev/null)" ]]; then
  echo "RESTORE_DIR $RESTORE_DIR is not empty; refusing to overwrite it." >&2
  exit 2
fi
mkdir -p "$RESTORE_DIR" && chmod 700 "$RESTORE_DIR"

started=$(date +%s)
restore_args=(--stanza="$STANZA" --pg1-path="$RESTORE_DIR" --archive-mode=off)
if [[ -n "$TARGET" ]]; then
  restore_args+=(--type=time --target="$TARGET" --target-action=promote)
else
  restore_args+=(--type=default)  # replay all archived WAL: the most recent state
fi
echo "==> pgbackrest restore ${restore_args[*]}"
pgbackrest "${CONFIG_ARGS[@]}" "${restore_args[@]}" restore

# The restored server must not archive into the production repository or listen outside.
cat >> "$RESTORE_DIR/postgresql.auto.conf" <<CONF
port = $RESTORE_PORT
listen_addresses = ''
unix_socket_directories = '/tmp'
archive_mode = off
CONF

cleanup() { pg_ctl -D "$RESTORE_DIR" -m fast stop >/dev/null 2>&1 || true; }
trap cleanup EXIT
pg_ctl -D "$RESTORE_DIR" -l "$RESTORE_DIR/restore.log" -w -t 600 start

for _ in $(seq 1 600); do
  if [[ "$(psql -h /tmp -p "$RESTORE_PORT" -U postgres -d postgres -tAc 'select pg_is_in_recovery()')" == "f" ]]; then
    break
  fi
  sleep 1
done

q() { psql -h /tmp -p "$RESTORE_PORT" -U postgres -d aikids -tAc "$1"; }
echo "==> Checks on the restored database"
echo "in recovery:        $(psql -h /tmp -p "$RESTORE_PORT" -U postgres -d postgres -tAc 'select pg_is_in_recovery()')"
echo "migrations applied: $(q 'select count(*) from django_migrations')"
echo "users:              $(q 'select count(*) from users')"
echo "children:           $(q 'select count(*) from child_profiles')"
echo "audit log rows:     $(q 'select count(*) from audit_logs')"
echo "last audit entry:   $(q 'select max(created_at) from audit_logs')"
echo "==> Restore finished in $(( $(date +%s) - started )) s"
