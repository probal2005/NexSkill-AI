begin;

create table public.workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (
    jsonb_typeof(state) = 'object'
    and state ?& array['profile', 'careers', 'primary', 'learned']
    and octet_length(state::text) <= 20000
  ),
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;
revoke all on public.workspaces from public, anon, authenticated;
grant select, insert, update on public.workspaces to authenticated;

create policy owner_reads on public.workspaces for select to authenticated
  using (user_id = (select auth.uid()));
create policy owner_inserts on public.workspaces for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy owner_updates on public.workspaces for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

commit;
