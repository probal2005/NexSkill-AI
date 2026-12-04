begin;

create table private.mentor_daily_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  day date not null,
  calls smallint not null check (calls between 1 and 10)
);
alter table private.mentor_daily_usage enable row level security;
revoke all on private.mentor_daily_usage from public, anon, authenticated;

create function private.consume_mentor_quota() returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  today date := (pg_catalog.now() at time zone 'UTC')::date;
begin
  if owner_id is null then
    return false;
  end if;
  insert into private.mentor_daily_usage as usage (user_id, day, calls)
    values (owner_id, today, 1)
  on conflict (user_id) do update
    set calls = case when usage.day = today then usage.calls + 1 else 1 end,
        day = today
    where usage.day <> today or usage.calls < 10;
  return found;
end
$$;
revoke all on function private.consume_mentor_quota() from public, anon, authenticated;
grant execute on function private.consume_mentor_quota() to authenticated;

create function public.consume_mentor_quota() returns boolean
language sql volatile security invoker set search_path = ''
as $$ select private.consume_mentor_quota() $$;
revoke all on function public.consume_mentor_quota() from public, anon, authenticated;
grant execute on function public.consume_mentor_quota() to authenticated;

commit;
