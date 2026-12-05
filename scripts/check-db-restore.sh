#!/usr/bin/env bash
set -euo pipefail

repo=$(cd "$(dirname "$0")/.." && pwd)
scratch=$(mktemp -d)
container=''
cleanup() {
  if [[ -n "$container" ]]; then docker rm -f "$container" >/dev/null; fi
  rm -f "$scratch/database.dump"
  rmdir "$scratch"
}
trap cleanup EXIT

container=$(docker run --detach --network none --env POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
for attempt in {1..40}; do
  if docker exec "$container" pg_isready -q -U postgres -h 127.0.0.1; then break; fi
  sleep 1
done
docker exec "$container" pg_isready -q -U postgres -h 127.0.0.1
docker exec "$container" createdb -U postgres original
docker exec "$container" createdb -U postgres restored
docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d original <<'SQL'
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
insert into auth.users values ('00000000-0000-0000-0000-000000000001');
SQL
for migration in "$repo"/supabase/migrations/*.sql; do
  docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d original < "$migration"
done
docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d original <<'SQL'
insert into public.workspaces(user_id,state)
values('00000000-0000-0000-0000-000000000001','{"profile":{"name":"Restore fixture"},"careers":[],"primary":null,"learned":[]}');
SQL
docker exec "$container" pg_dump -U postgres -Fc original > "$scratch/database.dump"
docker exec -i "$container" pg_restore -U postgres --exit-on-error -d restored < "$scratch/database.dump"
docker exec -i "$container" psql -q -v ON_ERROR_STOP=1 -U postgres -d restored <<'SQL'
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
do $$ begin
  if (select state #>> '{profile,name}' from public.workspaces) is distinct from 'Restore fixture' then
    raise exception 'The restored owner record is missing';
  end if;
  if not exists(select 1 from public.career_catalog where id='active') then
    raise exception 'The restored catalog is missing';
  end if;
end $$;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
do $$ begin
  if exists(select 1 from public.workspaces) then raise exception 'Restored RLS exposed another account'; end if;
  if public.hub_can_moderate() then raise exception 'Restored moderator privileges were broadened'; end if;
end $$;
SQL
echo 'Disposable PostgreSQL dump and restore passed, including catalog data and owner-only access.'
