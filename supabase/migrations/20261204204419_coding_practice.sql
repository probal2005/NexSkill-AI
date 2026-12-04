begin;

create table public.practice_drafts (
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge text not null check (challenge in ('sum-even', 'count-words', 'paid-orders')),
  code text not null check (octet_length(code) <= 12000),
  primary key (user_id, challenge)
);
alter table public.practice_drafts enable row level security;
revoke all on public.practice_drafts from public, anon, authenticated;
grant select, insert, update on public.practice_drafts to authenticated;
create policy practice_draft_owner on public.practice_drafts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.practice_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge text not null check (challenge in ('sum-even', 'count-words', 'paid-orders')),
  passed smallint not null,
  total smallint not null check (total = 3 and passed between 0 and total),
  code text not null check (octet_length(code) <= 12000),
  created_at timestamptz not null default now()
);
create index practice_attempt_recent on public.practice_attempts (user_id, challenge, created_at desc);
alter table public.practice_attempts enable row level security;
revoke all on public.practice_attempts from public, anon, authenticated;
grant select on public.practice_attempts to authenticated;
grant insert (user_id, challenge, passed, total, code) on public.practice_attempts to authenticated;
create policy practice_attempt_reads on public.practice_attempts for select to authenticated
  using (user_id = (select auth.uid()));
create policy practice_attempt_inserts on public.practice_attempts for insert to authenticated
  with check (user_id = (select auth.uid()));

create function private.trim_practice_attempt_history() returns trigger
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text || ':' || new.challenge, 0));
  delete from public.practice_attempts
  where id in (
    select id from public.practice_attempts
    where user_id = new.user_id and challenge = new.challenge
    order by created_at desc, id desc
    offset 10
  );
  return new;
end
$$;
revoke all on function private.trim_practice_attempt_history() from public, anon, authenticated;
create trigger retain_recent_practice_attempts
  after insert on public.practice_attempts
  for each row execute function private.trim_practice_attempt_history();

create table private.practice_daily_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  day date not null,
  calls smallint not null check (calls between 1 and 12)
);
alter table private.practice_daily_usage enable row level security;
revoke all on private.practice_daily_usage from public, anon, authenticated;

create function private.consume_practice_quota() returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  today date := (pg_catalog.now() at time zone 'UTC')::date;
begin
  if owner_id is null then
    return false;
  end if;
  insert into private.practice_daily_usage as usage (user_id, day, calls)
    values (owner_id, today, 1)
  on conflict (user_id) do update
    set calls = case when usage.day = today then usage.calls + 1 else 1 end,
        day = today
    where usage.day <> today or usage.calls < 12;
  return found;
end
$$;
revoke all on function private.consume_practice_quota() from public, anon, authenticated;
grant execute on function private.consume_practice_quota() to authenticated;

create function public.consume_practice_quota() returns boolean
language sql volatile security invoker set search_path = ''
as $$ select private.consume_practice_quota() $$;
revoke all on function public.consume_practice_quota() from public, anon, authenticated;
grant execute on function public.consume_practice_quota() to authenticated;

commit;
