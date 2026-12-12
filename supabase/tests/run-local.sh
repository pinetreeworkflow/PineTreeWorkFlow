#!/usr/bin/env bash
# Runs the four migrations on a throwaway local Postgres (16+) with small
# stand-ins for Supabase's auth and storage schemas, then runs the security tests.
# Needs the Postgres server binaries (initdb, pg_ctl) and psql on this machine.
set -euo pipefail
cd "$(dirname "$0")/../.."

PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$PGBIN/initdb" ] || { echo "Postgres server binaries not found. Set PGBIN=/path/to/postgres/bin"; exit 1; }

WORK="$(mktemp -d)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then          # Postgres refuses to run as root
  id postgres >/dev/null 2>&1 || useradd -r postgres
  chown -R postgres "$WORK"
  RUN_AS=(su postgres -s /bin/bash -c)
fi
run() { if [ ${#RUN_AS[@]} -gt 0 ]; then "${RUN_AS[@]}" "$*"; else bash -c "$*"; fi; }

cleanup() { run "'$PGBIN/pg_ctl' -D '$WORK/data' -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

run "'$PGBIN/initdb' -D '$WORK/data' -U postgres -A trust" >/dev/null
run "'$PGBIN/pg_ctl' -D '$WORK/data' -o \"-k '$WORK' -c listen_addresses=''\" -l '$WORK/log' -w start" >/dev/null

PSQL=(psql -h "$WORK" -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f supabase/tests/supabase_stubs.sql
for f in supabase/migrations/*.sql; do
  echo "Applying $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
"${PSQL[@]}" -o /dev/null -f supabase/tests/rls_test.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'
