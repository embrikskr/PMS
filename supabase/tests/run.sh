#!/usr/bin/env bash
# Kjører alle migrasjoner mot en lokal Postgres 16 med Supabase-stub, og deretter RLS-testene.
set -euo pipefail
cd "$(dirname "$0")/.."
DB=${DB:-fj_test}
PSQL="sudo -u postgres psql -q -v ON_ERROR_STOP=1"
$PSQL -c "drop database if exists $DB" -c "create database $DB"
$PSQL -d $DB -f tests/00_supabase_stub.sql
for f in migrations/*.sql; do echo "== $f"; $PSQL -d $DB -f "$f"; done
[ -f seed.sql ] && { echo "== seed.sql"; $PSQL -d $DB -f seed.sql; }
for f in tests/[1-9]*.sql; do echo "== $f"; $PSQL -d $DB -f "$f"; done
echo "OK"
