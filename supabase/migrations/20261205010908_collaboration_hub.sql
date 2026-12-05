begin;
create table public.hub_orgs (
 id uuid primary key default gen_random_uuid(), name text not null check(char_length(name) between 2 and 100),
 kind text not null check(kind in ('campus','employer'))
);
create table public.hub_members (
 org uuid references public.hub_orgs on delete cascade, person uuid references auth.users on delete cascade,
 role text not null check(role in ('manager','member')), primary key(org,person)
);
create table public.hub_jobs (
 id uuid primary key default gen_random_uuid(), org uuid not null references public.hub_orgs on delete cascade,
 title text not null check(char_length(title) between 2 and 100), description text not null check(char_length(description) between 10 and 2000),
 skill text not null check(skill in ('javascript','python','sql','react','git','html','pandas','ml')),
 open boolean not null default true, created_at timestamptz not null default now()
);
create table public.hub_applications (
 id uuid primary key default gen_random_uuid(), job uuid not null references public.hub_jobs on delete cascade,
 candidate uuid not null references auth.users on delete cascade, portfolio uuid,
 status text not null default 'submitted' check(status in ('submitted','interview','closed','withdrawn')),
 created_at timestamptz not null default now(), unique(job,candidate)
);
create table public.hub_submissions (
 id uuid primary key default gen_random_uuid(), org uuid not null references public.hub_orgs on delete cascade,
 student uuid not null references auth.users on delete cascade, project text not null check(project in ('reading-log','dataset-report','accessible-directory','model-evaluation','release-simulation')),
 evidence text not null check(char_length(evidence) between 9 and 240 and evidence ~ '^https://'),
 status text not null default 'pending' check(status in ('pending','accepted','revise')),
 feedback text check(char_length(feedback)<=1000), created_at timestamptz not null default now()
);
create table public.hub_posts (
 id uuid primary key default gen_random_uuid(), parent uuid references public.hub_posts on delete cascade,
 author uuid not null references auth.users on delete cascade, title text check(char_length(title) between 2 and 100),
 body text not null check(char_length(body) between 2 and 2000), hidden boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.hub_reports (
 id uuid primary key default gen_random_uuid(), post uuid not null references public.hub_posts on delete cascade,
 reporter uuid not null references auth.users on delete cascade,
 reason text not null check(char_length(reason) between 5 and 500),
 resolved boolean not null default false, created_at timestamptz not null default now(), unique(post,reporter)
);
create table private.hub_moderators (person uuid primary key references auth.users on delete cascade);
create table private.hub_audit (
 id uuid primary key default gen_random_uuid(), actor uuid references auth.users on delete set null,
 event text not null, target uuid not null, recorded_at timestamptz not null default now()
);
alter table private.hub_moderators enable row level security;
alter table private.hub_audit enable row level security;
revoke all on private.hub_moderators,private.hub_audit from public,anon,authenticated;

create function private.hub_member (target uuid, manager boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.hub_members where org=target and person=(select auth.uid()) and (not manager or role='manager'))
$$;
create function private.hub_moderator() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.hub_moderators where person=(select auth.uid()))
$$;
revoke all on function private.hub_member(uuid,boolean),private.hub_moderator() from public,anon;
grant execute on function private.hub_member(uuid,boolean),private.hub_moderator() to authenticated;

do $$
declare t text;
begin
 foreach t in array array['hub_orgs','hub_members','hub_jobs','hub_applications','hub_submissions','hub_posts','hub_reports'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public,anon,authenticated',t);
   execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
-- Author IDs are not part of the discussion feed.
revoke select on public.hub_posts from authenticated;
grant select(id,parent,title,body,hidden,created_at) on public.hub_posts to authenticated;
create policy hub_org_visibility on public.hub_orgs for select to authenticated using(kind='employer' or private.hub_member(id));
create policy hub_member_visibility on public.hub_members for select to authenticated using(person=(select auth.uid()) or private.hub_member(org,true));
create policy hub_job_visibility on public.hub_jobs for select to authenticated using(open or private.hub_member(org,true) or exists(
 select 1 from public.hub_applications a where a.job=hub_jobs.id and a.candidate=(select auth.uid())));
-- Use a definer lookup to avoid recursive job/application RLS evaluation.
create function private.hub_job_manager(target uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.hub_jobs j where j.id=target and private.hub_member(j.org,true))
$$;
revoke all on function private.hub_job_manager(uuid) from public,anon;
grant execute on function private.hub_job_manager(uuid) to authenticated;
create policy hub_application_visibility on public.hub_applications for select to authenticated using(
 candidate=(select auth.uid()) or (status<>'withdrawn' and private.hub_job_manager(job)));
create policy hub_submission_visibility on public.hub_submissions for select to authenticated using(student=(select auth.uid()) or private.hub_member(org,true));
create function private.hub_thread_visible(target uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.hub_posts where id=target and parent is null and not hidden)
$$;
revoke all on function private.hub_thread_visible(uuid) from public,anon;
grant execute on function private.hub_thread_visible(uuid) to authenticated;
create policy hub_post_visibility on public.hub_posts for select to authenticated using(
 (not hidden and (parent is null or private.hub_thread_visible(parent))) or private.hub_moderator());
create policy hub_report_visibility on public.hub_reports for select to authenticated using(private.hub_moderator());

create function private.hub_action(operation text, data jsonb) returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 ref uuid := nullif(data->>'id','')::uuid;
 target uuid;
 parent_id uuid;
 label text := btrim(data->>'title');
 value text := btrim(data->>'body');
 decision text := data->>'status';
 share_id uuid;
begin
 if actor is null then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text, 61));
 case operation
 when 'job' then
   if private.hub_member(ref,true) and exists(select 1 from public.hub_orgs where id=ref and kind='employer') then
     insert into public.hub_jobs(org,title,description,skill) values(ref,label,value,data->>'skill') returning id into target;
   end if;
 when 'close-job' then
   update public.hub_jobs set open=false where id=ref and open and private.hub_member(org,true) returning id into target;
 when 'apply' then
   if (data->'consent') is distinct from 'true'::jsonb then return null; end if;
   select p.share_id into share_id from public.shared_profiles p where p.user_id=actor;
   if share_id is null then return null; end if;
   perform 1 from public.hub_jobs where id=ref and open for update;
   if not found then return null; end if;
   insert into public.hub_applications(job,candidate,portfolio) values(ref,actor,share_id)
     on conflict(job,candidate) do nothing returning id into target;
 when 'withdraw' then
   update public.hub_applications set status='withdrawn',portfolio=null where id=ref and candidate=actor and status<>'withdrawn' returning id into target;
 when 'application-review' then
   if decision in ('interview','closed') then
     update public.hub_applications set status=decision where id=ref and status in ('submitted','interview')
       and status<>decision and candidate<>actor and private.hub_job_manager(job) returning id into target;
   end if;
 when 'submit-project' then
   if private.hub_member(ref) and exists(select 1 from public.hub_orgs where id=ref and kind='campus')
     and (select count(*) from public.hub_submissions where student=actor and created_at>now()-interval '1 day')<12 then
     insert into public.hub_submissions(org,student,project,evidence) values(ref,actor,data->>'project',data->>'evidence') returning id into target;
   end if;
 when 'project-review' then
   if decision in ('accepted','revise') and char_length(value) between 5 and 1000 then
     update public.hub_submissions set status=decision,feedback=value where id=ref and status='pending'
       and student<>actor and private.hub_member(org,true) returning id into target;
   end if;
 when 'enroll' then
   if private.hub_member(ref,true) and exists(select 1 from public.hub_orgs where id=ref and kind='campus') then
     insert into public.hub_members(org,person,role) values(ref,(data->>'person')::uuid,'member')
       on conflict(org,person) do nothing returning org into target;
   end if;
 when 'unenroll' then
   delete from public.hub_members where org=ref and person=(data->>'person')::uuid and role='member'
     and private.hub_member(ref,true) and exists(select 1 from public.hub_orgs where id=ref and kind='campus') returning org into target;
 when 'thread','reply' then
   if (select count(*) from public.hub_posts where author=actor and created_at>now()-interval '1 hour')>=15 then return null; end if;
   if operation='reply' then
     parent_id := ref;
     if not private.hub_thread_visible(parent_id) then return null; end if;
   elsif label is null then return null;
   end if;
   insert into public.hub_posts(parent,author,title,body) values(parent_id,actor,case when operation='thread' then label end,value) returning id into target;
 when 'report' then
   if (select count(*) from public.hub_reports where reporter=actor and created_at>now()-interval '1 hour')>=10 then return null; end if;
   if exists(select 1 from public.hub_posts where id=ref and not hidden and (parent is null or private.hub_thread_visible(parent))) then
      insert into public.hub_reports(post,reporter,reason) values(ref,actor,value)
        on conflict(post,reporter) do nothing returning id into target;
   end if;
 when 'moderate' then
   if private.hub_moderator() and decision in ('dismiss','hide') then
     update public.hub_reports set resolved=true where id=ref and not resolved returning post into parent_id;
     if found then
       if decision='hide' then update public.hub_posts set hidden=true where id=parent_id; end if;
       target := ref;
     end if;
   end if;
 else return null;
 end case;
 if target is not null then insert into private.hub_audit(actor,event,target) values(actor,operation,target); end if;
 return target;
end $$;
create function public.hub_action(operation text,data jsonb) returns uuid
language sql volatile security invoker set search_path='' as $$ select private.hub_action(operation,data) $$;
create function public.hub_can_moderate() returns boolean
language sql stable security invoker set search_path='' as $$ select private.hub_moderator() $$;
revoke all on function private.hub_action(text,jsonb),public.hub_action(text,jsonb),public.hub_can_moderate() from public,anon;
grant execute on function private.hub_action(text,jsonb),public.hub_action(text,jsonb),public.hub_can_moderate() to authenticated;
commit;
