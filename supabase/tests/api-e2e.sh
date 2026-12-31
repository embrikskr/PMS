#!/usr/bin/env bash
# Tester det åpne API-et mot en ekte database (Postgres + PostgREST), uten Supabase.
# Krever: Postgres 16 lokalt, og PostgREST-binæren i POSTGREST (last ned fra github.com/PostgREST/postgrest/releases).
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${POSTGREST:?Sett POSTGREST til stien til postgrest-programmet}"
DB=fj_api_test; SECRET=lokal-test-hemmelighet-minst-32-tegn-lang; PORT=54399
DB=$DB bash supabase/tests/run.sh > /tmp/api-e2e-db.log 2>&1 || { tail -20 /tmp/api-e2e-db.log; exit 1; }
sudo -u postgres psql -q -d $DB <<SQL
do \$\$ begin create role authenticator_test login password 'test' noinherit; exception when duplicate_object then null; end \$\$;
grant anon, authenticated, service_role to authenticator_test;
SQL
PGRST_DB_URI="postgres://authenticator_test:test@127.0.0.1:5432/$DB" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon \
  PGRST_JWT_SECRET=$SECRET PGRST_SERVER_PORT=$PORT PGRST_DB_MAX_ROWS=1000 PGRST_LOG_LEVEL=crit "$POSTGREST" > /tmp/postgrest-test.log 2>&1 &
trap 'kill %1' EXIT
for _ in $(seq 50); do curl -s "localhost:$PORT/" -o /dev/null && break; sleep 0.2; done
KEY=$(node -e "
const c=require('crypto'),b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const h=b({alg:'HS256',typ:'JWT'})+'.'+b({role:'service_role',exp:4102444800});
console.log(h+'.'+c.createHmac('sha256','$SECRET').update(h).digest('base64url'))")
API_E2E_POSTGREST="http://localhost:$PORT" NEXT_PUBLIC_SUPABASE_URL="http://localhost:54398" NEXT_PUBLIC_SUPABASE_ANON_KEY="$KEY" SUPABASE_SERVICE_ROLE_KEY="$KEY" \
  npx vitest run src/lib/api/api.e2e.test.ts
