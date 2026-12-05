begin;

create table public.skill_credentials (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null unique references public.exam_attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  skill text not null check (skill = 'javascript'),
  version text not null,
  score smallint not null check (score between 80 and 100),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '1 year'),
  publicly_shared boolean not null default false,
  revoked_at timestamptz,
  check (expires_at > issued_at)
);
create index credential_owner on public.skill_credentials(user_id, issued_at desc);
alter table public.skill_credentials enable row level security;
revoke all on public.skill_credentials from public, anon, authenticated;
grant select on public.skill_credentials to authenticated;
grant update (publicly_shared) on public.skill_credentials to authenticated;
create policy credential_owner_reads on public.skill_credentials for select to authenticated using (user_id = (select auth.uid()));
create policy credential_owner_sharing on public.skill_credentials for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function private.issue_exam_credential() returns trigger
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if new.state = 'graded' and new.passed is true and new.grade >= 80
    and new.integrity = 'clear' and new.appeal <> 'open'
    and new.version = 'javascript-streak-v1' then
    insert into public.skill_credentials (attempt_id,user_id,skill,version,score)
      values (new.id,new.user_id,'javascript',new.version,new.grade)
      on conflict (attempt_id) do nothing;
  end if;
  return new;
end
$$;
revoke all on function private.issue_exam_credential() from public, anon, authenticated;
create trigger issue_exam_credential after insert or update of state, grade, passed, integrity, appeal on public.exam_attempts
  for each row execute function private.issue_exam_credential();
insert into public.skill_credentials (attempt_id,user_id,skill,version,score)
  select id,user_id,'javascript',version,grade from public.exam_attempts
  where version = 'javascript-streak-v1' and state = 'graded' and passed is true and grade >= 80
    and integrity = 'clear' and appeal <> 'open'
  on conflict (attempt_id) do nothing;

create function private.skill_credential_status(expiry timestamptz, revocation timestamptz, integrity text, appeal text) returns text
language sql stable security invoker set search_path = ''
as $$ select case
  when revocation is not null then 'revoked'
  when expiry <= pg_catalog.now() then 'expired'
  when integrity <> 'clear' or appeal = 'open' then 'suspended'
  else 'active' end $$;
revoke all on function private.skill_credential_status(timestamptz,timestamptz,text,text) from public, anon;

create function public.my_skill_credentials()
returns table(id uuid,skill text,version text,score smallint,issued_at timestamptz,expires_at timestamptz,publicly_shared boolean,status text)
language sql stable security invoker set search_path = ''
as $$
  select c.id,c.skill,c.version,c.score,c.issued_at,c.expires_at,c.publicly_shared,
    private.skill_credential_status(c.expires_at,c.revoked_at,a.integrity,a.appeal)
  from public.skill_credentials c join public.exam_attempts a on a.id=c.attempt_id
  where c.user_id=(select auth.uid()) order by c.issued_at desc limit 50
$$;
revoke all on function public.my_skill_credentials() from public, anon;
grant execute on function public.my_skill_credentials(), private.skill_credential_status(timestamptz,timestamptz,text,text) to authenticated;

create function private.verify_skill_credential(credential_id uuid)
returns table(id uuid,skill text,version text,score smallint,issued_at timestamptz,expires_at timestamptz,status text)
language sql stable security definer set search_path = ''
as $$
  select c.id,c.skill,c.version,c.score,c.issued_at,c.expires_at,
    private.skill_credential_status(c.expires_at,c.revoked_at,a.integrity,a.appeal)
  from public.skill_credentials c join public.exam_attempts a on a.id=c.attempt_id
  where c.id=credential_id and c.publicly_shared
$$;
create function public.verify_skill_credential(credential_id uuid)
returns table(id uuid,skill text,version text,score smallint,issued_at timestamptz,expires_at timestamptz,status text)
language sql stable security invoker set search_path = ''
as $$ select * from private.verify_skill_credential(credential_id) $$;
revoke all on function public.verify_skill_credential(uuid),private.verify_skill_credential(uuid) from public, anon, authenticated;
grant execute on function public.verify_skill_credential(uuid),private.verify_skill_credential(uuid) to anon, authenticated;

create function private.revoke_skill_credential(credential_id uuid, reason text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare exam_id uuid;
begin
  if not private.exam_reviewer_ready() or coalesce(char_length(btrim(reason)),0) not between 10 and 600 then return false; end if;
  update public.skill_credentials set revoked_at=pg_catalog.now()
    where id=credential_id and user_id<>(select auth.uid()) and revoked_at is null
    returning attempt_id into exam_id;
  if not found then return false; end if;
  insert into private.exam_events(attempt_id, actor_id, kind, detail)
    values(exam_id,auth.uid(),'credential-revoked',btrim(reason));
  return true;
end
$$;
create function public.revoke_skill_credential(credential_id uuid, reason text) returns boolean
language sql volatile security invoker set search_path = ''
as $$ select private.revoke_skill_credential(credential_id, reason) $$;
revoke all on function public.revoke_skill_credential(uuid,text),private.revoke_skill_credential(uuid,text) from public, anon;
grant execute on function public.revoke_skill_credential(uuid,text),private.revoke_skill_credential(uuid,text) to authenticated;

alter table public.shared_profiles
  add column careers jsonb not null default '[]'::jsonb check (jsonb_typeof(careers)='array' and octet_length(careers::text)<=8000),
  add column projects jsonb not null default '[]'::jsonb check (jsonb_typeof(projects)='array' and octet_length(projects::text)<=8000),
  add column show_credentials boolean not null default false;
create function private.lookup_portfolio(profile_id uuid)
returns table(name text,headline text,bio text,careers jsonb,projects jsonb,credentials jsonb)
language sql stable security definer set search_path = ''
as $$
  select p.name,p.headline,p.bio,p.careers,p.projects,
    case when p.show_credentials then coalesce((
      select jsonb_agg(jsonb_build_object('id',c.id,'skill',c.skill) order by c.issued_at desc)
      from public.skill_credentials c join public.exam_attempts a on a.id=c.attempt_id
      where c.user_id=p.user_id and c.publicly_shared
        and private.skill_credential_status(c.expires_at,c.revoked_at,a.integrity,a.appeal)='active'
    ), '[]'::jsonb) else '[]'::jsonb end
  from public.shared_profiles p where p.share_id=profile_id
$$;
create function public.lookup_portfolio(profile_id uuid)
returns table(name text,headline text,bio text,careers jsonb,projects jsonb,credentials jsonb)
language sql stable security invoker set search_path = ''
as $$ select * from private.lookup_portfolio(profile_id) $$;
revoke all on function private.lookup_portfolio(uuid),public.lookup_portfolio(uuid) from public, anon, authenticated;
grant execute on function private.lookup_portfolio(uuid),public.lookup_portfolio(uuid) to anon, authenticated;

create table public.resume_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  career text check (career is null or career ~ '^[a-z][a-z0-9-]{0,63}$'),
  content text not null check (char_length(content) between 1 and 6000 and octet_length(content)<=12000),
  created_at timestamptz not null default pg_catalog.clock_timestamp()
);
create index resume_revision_owner on public.resume_revisions(user_id,created_at desc);
alter table public.resume_revisions enable row level security;
revoke all on public.resume_revisions from public, anon, authenticated;
grant select on public.resume_revisions to authenticated;
grant insert (user_id,career,content) on public.resume_revisions to authenticated;
create policy resume_revision_owner_reads on public.resume_revisions for select to authenticated using (user_id=(select auth.uid()));
create policy resume_revision_owner_inserts on public.resume_revisions for insert to authenticated with check (user_id=(select auth.uid()));

create function private.limit_resume_revisions() returns trigger
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 8));
  delete from public.resume_revisions where id in (
    select id from public.resume_revisions where user_id=new.user_id order by created_at desc,id desc offset 10
  );
  return new;
end
$$;
revoke all on function private.limit_resume_revisions() from public, anon, authenticated;
create trigger limit_resume_revisions after insert on public.resume_revisions for each row execute function private.limit_resume_revisions();

commit;
