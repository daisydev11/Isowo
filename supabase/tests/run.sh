#!/usr/bin/env bash
# Isowo database tests.
#
# Builds a throwaway PostgreSQL 16 cluster, adds minimal stand-ins for the
# Supabase roles and schemas, applies every migration from scratch (twice, to
# prove they can be re-run), loads seed.sql and runs the tests as simulated
# API users. Prints PASS/FAIL per test and a final count, then stops and
# removes the cluster.
#
#   ./run.sh            run everything
#   KEEP=1 ./run.sh     leave the cluster running afterwards (for debugging)
#
# Settings (environment):
#   PG_BIN      PostgreSQL binaries        default /usr/lib/postgresql/16/bin
#   PGTEST_DIR  where the cluster lives    default ${TMPDIR:-/tmp}/isowo-pgtest
#   PGTEST_PORT port to listen on          default 54329
#   PG_OS_USER  OS user that runs postgres default postgres (when started as root)
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(dirname "$HERE")"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
PGTEST_DIR="${PGTEST_DIR:-${TMPDIR:-/tmp}/isowo-pgtest}"
PORT="${PGTEST_PORT:-54329}"
PG_OS_USER="${PG_OS_USER:-postgres}"
DATA="$PGTEST_DIR/data"
OUT="$PGTEST_DIR/out"
DB=isowo_test

as_pg() { if [ "$(id -u)" = "0" ]; then runuser -u "$PG_OS_USER" -- "$@"; else "$@"; fi; }
psql_() { "$PG_BIN/psql" -X -q -h 127.0.0.1 -p "$PORT" -U postgres -v ON_ERROR_STOP=1 "$@"; }

stop_cluster() {
  if [ -f "$DATA/postmaster.pid" ]; then
    as_pg "$PG_BIN/pg_ctl" -D "$DATA" -m fast -w stop >/dev/null 2>&1 || true
  fi
}
cleanup() {
  if [ "${KEEP:-0}" = "1" ]; then
    echo "Cluster left running on port $PORT (data in $DATA)."
  else
    stop_cluster
    rm -rf "$DATA"
    echo "Test cluster stopped and removed."
  fi
}
trap cleanup EXIT

# ---------------------------------------------------------------- cluster
mkdir -p "$PGTEST_DIR" "$OUT"
if [ "$(id -u)" = "0" ]; then chown "$PG_OS_USER" "$PGTEST_DIR" "$OUT"; fi
stop_cluster
rm -rf "$DATA"
as_pg "$PG_BIN/initdb" -D "$DATA" -U postgres -A trust -E UTF8 --locale=C >/dev/null || { echo "initdb failed"; exit 2; }
as_pg "$PG_BIN/pg_ctl" -D "$DATA" -w -l "$PGTEST_DIR/postgres.log" \
  -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories='' -c fsync=off" start >/dev/null \
  || { echo "postgres did not start; see $PGTEST_DIR/postgres.log"; exit 2; }
psql_ -d postgres -c "create database $DB" || exit 2

# ------------------------------------------------------------- migrations
apply() {
  local label="$1"; shift
  if ! psql_ -d "$DB" -f "$1" >"$OUT/apply.log" 2>&1; then
    echo "FAIL: $label"; sed 's/^/    /' "$OUT/apply.log"; return 1
  fi
}
echo "== Applying Supabase stand-ins, migrations and seed"
apply "stubs" "$HERE/00_supabase_stubs.sql" || exit 2
for pass in 1 2; do
  for f in "$ROOT"/migrations/*.sql "$ROOT/seed.sql"; do
    apply "apply $(basename "$f") (pass $pass)" "$f" || exit 2
  done
done
echo "PASS: every migration and seed.sql apply cleanly on a fresh database" | tee "$OUT/results.txt"
echo "PASS: every migration and seed.sql can be applied a second time" | tee -a "$OUT/results.txt"
apply "helpers" "$HERE/01_test_helpers.sql" || exit 2

# The one-file copy for the SQL editor must match the migration files, and
# must itself build a database from nothing.
if "$ROOT/build_all_migrations.sh" --stdout | cmp -s - "$ROOT/all_migrations.sql"; then
  echo "PASS: all_migrations.sql matches the migration files" | tee -a "$OUT/results.txt"
else
  echo "FAIL: all_migrations.sql is out of date (run supabase/build_all_migrations.sh)" | tee -a "$OUT/results.txt"
fi
psql_ -d postgres -c "create database ${DB}_onefile" || exit 2
if psql_ -d "${DB}_onefile" -f "$HERE/00_supabase_stubs.sql" >"$OUT/apply.log" 2>&1 \
   && psql_ -d "${DB}_onefile" -f "$ROOT/all_migrations.sql" >>"$OUT/apply.log" 2>&1 \
   && [ "$(psql_ -At -d "${DB}_onefile" -c "select count(*) from pg_tables where schemaname = 'public'")" = \
        "$(psql_ -At -d "$DB" -c "select count(*) from pg_tables where schemaname = 'public'")" ]; then
  echo "PASS: all_migrations.sql builds the same tables on an empty database" | tee -a "$OUT/results.txt"
else
  echo "FAIL: all_migrations.sql does not apply cleanly on an empty database" | tee -a "$OUT/results.txt"; sed 's/^/    /' "$OUT/apply.log" | tail -5
fi
psql_ -d postgres -c "drop database ${DB}_onefile" || true

# ------------------------------------------------------------------ tests
run_sql() {
  echo "== $(basename "$1")"
  # A statement that errors outside an assertion is itself a failure.
  "$PG_BIN/psql" -X -q -h 127.0.0.1 -p "$PORT" -U postgres -d "$DB" -f "$1" >"$OUT/last.log" 2>&1
  grep -E '(PASS|FAIL): ' "$OUT/last.log" | sed -E 's/^.*(PASS|FAIL): /\1: /' | tee -a "$OUT/results.txt"
  if grep -E 'ERROR:' "$OUT/last.log" >/dev/null; then
    echo "FAIL: $(basename "$1") raised an error outside an assertion" | tee -a "$OUT/results.txt"
    grep -E -A3 'ERROR:' "$OUT/last.log" | sed 's/^/    /'
  fi
}
for f in "$HERE"/[1-8]*.sql; do run_sql "$f"; done

export PG_BIN PORT DB OUT
echo "== 90_concurrency.sh"
bash "$HERE/90_concurrency.sh" 2>&1 | tee -a "$OUT/results.txt"

# ---------------------------------------------------------------- summary
PASSED=$(grep -c '^PASS: ' "$OUT/results.txt" || true)
FAILED=$(grep -c '^FAIL: ' "$OUT/results.txt" || true)
echo
echo "================================================"
echo "  $PASSED passed, $FAILED failed, $((PASSED + FAILED)) total"
echo "================================================"
[ "$FAILED" = "0" ] && [ "$PASSED" -gt 0 ]
