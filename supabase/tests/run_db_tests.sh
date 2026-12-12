#!/usr/bin/env bash
# Spins up a throwaway local Postgres, applies the migration, and runs the permission tests.
# Needs Postgres 15+ installed (initdb, pg_ctl, psql). Does not touch your Supabase project.
set -euo pipefail
cd "$(dirname "$0")"
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1 || true); [ -n "$BIN" ] && export PATH="$BIN:$PATH"
DIR=$(mktemp -d); trap 'pg_ctl -D "$DIR/data" stop >/dev/null 2>&1 || true; rm -rf "$DIR"' EXIT
initdb -D "$DIR/data" -A trust >/dev/null
pg_ctl -D "$DIR/data" -o "-p 5544 -k $DIR" -l "$DIR/log" start >/dev/null; sleep 2
export PGHOST="$DIR" PGPORT=5544 PGUSER=${USER:-postgres}
createdb t
psql -d t -q -v ON_ERROR_STOP=1 -f stub_supabase.sql
psql -d t -q -v ON_ERROR_STOP=1 -f ../migrations/0001_init.sql
psql -d t -q -c "grant select,insert,update,delete on public.docs to authenticated"
sed "s#psql -h /tmp/pg -p 5544 -U postgres -d t#psql -d t#" rls_test.sh | bash
