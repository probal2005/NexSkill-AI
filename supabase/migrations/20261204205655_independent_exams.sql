begin;

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  version text not null check (version = 'javascript-streak-v1'),
  state text not null default 'active' check (state in ('active','submitted','graded','expired')),
  started_at timestamptz not null,
  deadline timestamptz not null,
  draft text not null default '' check (octet_length(draft) <= 12000),
  submitted_at timestamptz,
  grading_attempts smallint not null default 0 check (grading_attempts between 0 and 3),
  grade smallint check (grade between 0 and 100),
  passed_tests smallint,
  test_count smallint,
  passed boolean,
  integrity text not null default 'unreviewed' check (integrity in ('unreviewed','clear','review-required','confirmed')),
  flags smallint not null default 0 check (flags between 0 and 100),
  appeal text not null default 'none' check (appeal in ('none','open','upheld','rejected')),
  appeal_reason text,
  review_note text,
  lease_id uuid,
  lease_until timestamptz,
  check (deadline > started_at)
);
create unique index one_open_exam_per_user on public.exam_attempts(user_id) where state = 'active';
create index exam_history_owner on public.exam_attempts(user_id, started_at desc);
alter table public.exam_attempts enable row level security;
revoke all on public.exam_attempts from public, anon, authenticated;
grant select (id,user_id,version,state,started_at,deadline,draft,submitted_at,grade,grading_attempts,passed_tests,test_count,passed,integrity,flags,appeal,appeal_reason,review_note) on public.exam_attempts to authenticated;
create policy exam_owner_reads on public.exam_attempts for select to authenticated using (user_id = (select auth.uid()));

create table private.exam_reviewers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table private.exam_events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  kind text not null,
  detail text,
  recorded_at timestamptz not null default now()
);
create index exam_event_attempt on private.exam_events(attempt_id, recorded_at);
alter table private.exam_reviewers enable row level security;
alter table private.exam_events enable row level security;
revoke all on private.exam_reviewers, private.exam_events from public, anon, authenticated;

create function public.start_independent_exam(owner_id uuid) returns uuid
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  attempt uuid;
  now_at timestamptz := pg_catalog.clock_timestamp();
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 4));
  update public.exam_attempts set state = 'expired'
    where user_id = owner_id and state = 'active' and deadline <= now_at;
  select id into attempt from public.exam_attempts where user_id = owner_id and state = 'active';
  if attempt is not null then return attempt; end if;
  if (select count(*) from public.exam_attempts where user_id = owner_id and started_at > now_at - interval '1 day') >= 3 then
    return null;
  end if;
  insert into public.exam_attempts (user_id, version, started_at, deadline)
    values (owner_id, 'javascript-streak-v1', now_at, now_at + interval '20 minutes') returning id into attempt;
  insert into private.exam_events (attempt_id, actor_id, kind) values (attempt, owner_id, 'consent-and-start');
  return attempt;
end
$$;

create function public.record_exam_candidate_action(owner_id uuid, attempt uuid, operation text, value text) returns boolean
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  row_state public.exam_attempts%rowtype;
  now_at timestamptz;
begin
  select * into row_state from public.exam_attempts where id = attempt and user_id = owner_id for update;
  if not found then return false; end if;
  now_at := pg_catalog.clock_timestamp();
  if operation = 'appeal' and row_state.state = 'graded' and row_state.appeal = 'none'
    and char_length(btrim(value)) between 10 and 600 then
    update public.exam_attempts set appeal = 'open', appeal_reason = btrim(value) where id = attempt;
  elsif row_state.state <> 'active' or row_state.deadline <= now_at then
    return false;
  elsif operation = 'save' and octet_length(value) <= 12000 then
    update public.exam_attempts set draft = value where id = attempt;
    return true;
  elsif operation = 'submit' and octet_length(value) <= 12000 and btrim(value) <> '' then
    update public.exam_attempts set draft = value, state = 'submitted', submitted_at = now_at where id = attempt;
  elsif operation = 'flag' and row_state.flags < 100 and value in ('tab-hidden','paste-blocked','fullscreen-exit') then
    update public.exam_attempts set flags = flags + 1 where id = attempt;
  else
    return false;
  end if;
  insert into private.exam_events (attempt_id, actor_id, kind, detail)
    values (attempt, owner_id, operation, case when operation = 'flag' then value else null end);
  return true;
end
$$;

create function public.claim_exam_grading(owner_id uuid, attempt uuid)
returns table (lease uuid, source text, exam_version text)
language sql volatile security invoker set search_path = ''
as $$
  update public.exam_attempts
    set grading_attempts = grading_attempts + 1, lease_id = gen_random_uuid(), lease_until = pg_catalog.clock_timestamp() + interval '45 seconds'
    where id = attempt and user_id = owner_id and state = 'submitted'
      and grading_attempts < 3 and (lease_until is null or lease_until < pg_catalog.clock_timestamp())
    returning lease_id, draft, version
$$;

create function public.finish_exam_grading(attempt uuid, lease uuid, correct smallint) returns boolean
language plpgsql volatile security invoker set search_path = ''
as $$
begin
  if correct is null then
    update public.exam_attempts set lease_id = null, lease_until = null
      where id = attempt and state = 'submitted' and lease_id = lease;
    return found;
  end if;
  if correct not between 0 and 5 then return false; end if;
  update public.exam_attempts
    set state = 'graded', passed_tests = correct, test_count = 5, grade = correct * 20,
        passed = correct >= 4, integrity = case when flags > 0 then 'review-required' else 'clear' end,
        lease_id = null, lease_until = null
    where id = attempt and state = 'submitted' and lease_id = lease;
  if not found then return false; end if;
  insert into private.exam_events (attempt_id, kind, detail) values (attempt, 'graded', correct::text || '/5');
  return true;
end
$$;

create function private.exam_reviewer_ready() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from private.exam_reviewers where user_id = (select auth.uid())) $$;
create function public.exam_reviewer_ready() returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.exam_reviewer_ready() $$;

create function private.exam_review_queue()
returns table (id uuid, version text, grade smallint, integrity text, flags smallint, appeal text, appeal_reason text, submitted_at timestamptz, source text, signals jsonb)
language sql stable security definer set search_path = ''
as $$
  select a.id, a.version, a.grade, a.integrity, a.flags, a.appeal, a.appeal_reason, a.submitted_at, a.draft,
    coalesce((select jsonb_agg(jsonb_build_object('event', e.detail, 'at', e.recorded_at) order by e.recorded_at)
      from private.exam_events e where e.attempt_id = a.id and e.kind = 'flag'), '[]'::jsonb)
    from public.exam_attempts a
    where private.exam_reviewer_ready() and a.user_id <> (select auth.uid()) and a.state = 'graded'
      and (a.integrity = 'review-required' or (a.appeal = 'open' and not exists (
        select 1 from private.exam_events e where e.attempt_id = a.id
          and e.actor_id = (select auth.uid()) and e.kind in ('clear','confirm')
      ))) order by a.submitted_at limit 20
$$;
create function public.exam_review_queue()
returns table (id uuid, version text, grade smallint, integrity text, flags smallint, appeal text, appeal_reason text, submitted_at timestamptz, source text, signals jsonb)
language sql stable security invoker set search_path = ''
as $$ select * from private.exam_review_queue() $$;

create function private.record_exam_review(attempt uuid, decision text, note text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not private.exam_reviewer_ready() or coalesce(char_length(btrim(note)), 0) not between 10 and 600 then return false; end if;
  update public.exam_attempts
    set integrity = case decision when 'clear' then 'clear' when 'confirm' then 'confirmed' when 'uphold' then 'clear' else integrity end,
        appeal = case decision when 'uphold' then 'upheld' when 'reject' then 'rejected' else appeal end,
        review_note = btrim(note)
    where id = attempt and user_id <> (select auth.uid()) and state = 'graded'
      and ((decision in ('clear','confirm') and integrity = 'review-required')
        or (decision in ('uphold','reject') and appeal = 'open' and not exists (
          select 1 from private.exam_events e where e.attempt_id = attempt
            and e.actor_id = (select auth.uid()) and e.kind in ('clear','confirm')
        )));
  if not found then return false; end if;
  insert into private.exam_events (attempt_id, actor_id, kind, detail) values (attempt, auth.uid(), decision, btrim(note));
  return true;
end
$$;
create function public.record_exam_review(attempt uuid, decision text, note text) returns boolean
language sql volatile security invoker set search_path = ''
as $$ select private.record_exam_review(attempt, decision, note) $$;

grant usage on schema private to service_role;
grant select, insert, update on public.exam_attempts to service_role;
grant insert on private.exam_events to service_role;
revoke all on function public.start_independent_exam(uuid), public.record_exam_candidate_action(uuid,uuid,text,text),
  public.claim_exam_grading(uuid,uuid), public.finish_exam_grading(uuid,uuid,smallint) from public, anon, authenticated;
grant execute on function public.start_independent_exam(uuid), public.record_exam_candidate_action(uuid,uuid,text,text),
  public.claim_exam_grading(uuid,uuid), public.finish_exam_grading(uuid,uuid,smallint) to service_role;
revoke all on function private.exam_reviewer_ready(), public.exam_reviewer_ready(), private.exam_review_queue(),
  public.exam_review_queue(), private.record_exam_review(uuid,text,text), public.record_exam_review(uuid,text,text) from public, anon;
grant execute on function private.exam_reviewer_ready(), public.exam_reviewer_ready(), private.exam_review_queue(),
  public.exam_review_queue(), private.record_exam_review(uuid,text,text), public.record_exam_review(uuid,text,text) to authenticated;

create function public.independent_exam_active() returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists(select 1 from public.exam_attempts
    where user_id = (select auth.uid()) and state = 'active' and deadline > pg_catalog.now())
$$;
revoke all on function public.independent_exam_active() from public, anon;
grant execute on function public.independent_exam_active() to authenticated;

commit;
