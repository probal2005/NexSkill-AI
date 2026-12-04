begin;

create table public.career_catalog (
  id text primary key check (id = 'active'),
  catalog jsonb not null check (
    jsonb_typeof(catalog) = 'object'
    and catalog ?& array['careers', 'skills']
    and jsonb_typeof(catalog->'careers') = 'array'
    and jsonb_typeof(catalog->'skills') = 'object'
    and octet_length(catalog::text) <= 250000
  )
);
alter table public.career_catalog enable row level security;
revoke all on public.career_catalog from public, anon, authenticated;
grant select on public.career_catalog to anon, authenticated;
create policy public_catalog_reads on public.career_catalog for select to anon, authenticated using (true);

insert into public.career_catalog (id, catalog) values ('active', $catalog$
{
  "skills": {
    "git": {
      "name": "Git & version control",
      "description": "Track changes and collaborate through branches, commits, and pull requests.",
      "provider": "Git",
      "url": "https://git-scm.com/docs/gittutorial"
    },
    "javascript": {
      "name": "JavaScript",
      "description": "Build interactive applications using functions, arrays, and asynchronous browser APIs.",
      "provider": "MDN",
      "url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide"
    },
    "react": {
      "name": "React",
      "description": "Build accessible interfaces using reusable components and state.",
      "provider": "React",
      "url": "https://react.dev/learn"
    },
    "sql": {
      "name": "SQL",
      "description": "Query relational data with joins, aggregates, and filters.",
      "provider": "PostgreSQL",
      "url": "https://www.postgresql.org/docs/current/tutorial-sql.html"
    },
    "python": {
      "name": "Python",
      "description": "Write readable Python and model problems with standard collections.",
      "provider": "Python Software Foundation",
      "url": "https://docs.python.org/3/tutorial/"
    },
    "pandas": {
      "name": "Data analysis",
      "description": "Clean, join, and summarize tabular datasets using pandas.",
      "provider": "pandas",
      "url": "https://pandas.pydata.org/docs/getting_started/intro_tutorials/"
    },
    "ml": {
      "name": "Machine learning",
      "description": "Train and evaluate models using held-out data and meaningful metrics.",
      "provider": "scikit-learn",
      "url": "https://scikit-learn.org/stable/getting_started.html"
    },
    "html": {
      "name": "HTML & CSS",
      "description": "Build responsive pages with semantic HTML and modern CSS.",
      "provider": "MDN",
      "url": "https://developer.mozilla.org/en-US/docs/Learn_web_development"
    }
  },
  "careers": [
    {
      "id": "full-stack-developer",
      "name": "Full Stack Developer",
      "category": "Software engineering",
      "color": "blue",
      "description": "Build complete web applications from the interface to the database.",
      "skills": [
        {
          "id": "git",
          "weight": 1
        },
        {
          "id": "javascript",
          "weight": 3
        },
        {
          "id": "react",
          "weight": 3
        },
        {
          "id": "sql",
          "weight": 3
        }
      ]
    },
    {
      "id": "ai-ml-engineer",
      "name": "AI / ML Engineer",
      "category": "Artificial intelligence",
      "color": "violet",
      "description": "Develop, evaluate, and improve machine learning systems.",
      "skills": [
        {
          "id": "git",
          "weight": 1
        },
        {
          "id": "python",
          "weight": 3
        },
        {
          "id": "pandas",
          "weight": 2
        },
        {
          "id": "ml",
          "weight": 4
        }
      ]
    },
    {
      "id": "data-scientist",
      "name": "Data Scientist",
      "category": "Data and analytics",
      "color": "green",
      "description": "Turn raw datasets into analyses and predictive models.",
      "skills": [
        {
          "id": "python",
          "weight": 2
        },
        {
          "id": "sql",
          "weight": 3
        },
        {
          "id": "pandas",
          "weight": 3
        },
        {
          "id": "ml",
          "weight": 2
        }
      ]
    },
    {
      "id": "frontend-developer",
      "name": "Frontend Developer",
      "category": "Software engineering",
      "color": "blue",
      "description": "Create responsive, accessible interfaces for modern web products.",
      "skills": [
        {
          "id": "git",
          "weight": 1
        },
        {
          "id": "html",
          "weight": 3
        },
        {
          "id": "javascript",
          "weight": 3
        },
        {
          "id": "react",
          "weight": 3
        }
      ]
    }
  ]
}
$catalog$::jsonb);

create table public.shared_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  share_id uuid not null unique default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  headline text not null default '' check (char_length(headline) <= 120),
  bio text not null default '' check (char_length(bio) <= 1200)
);
alter table public.shared_profiles enable row level security;
revoke all on public.shared_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.shared_profiles to authenticated;
create policy shared_profile_owner on public.shared_profiles for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Resolve an opaque share ID without granting table enumeration.
create schema if not exists private;
grant usage on schema private to anon, authenticated;
create function private.lookup_shared_profile(profile_id uuid)
returns table (name text, headline text, bio text)
language sql stable security definer set search_path = ''
as $$
  select p.name, p.headline, p.bio
  from public.shared_profiles as p where p.share_id = profile_id
$$;
revoke all on function private.lookup_shared_profile(uuid) from public;
grant execute on function private.lookup_shared_profile(uuid) to anon, authenticated;

create function public.lookup_shared_profile(profile_id uuid)
returns table (name text, headline text, bio text)
language sql stable security invoker set search_path = ''
as $$ select * from private.lookup_shared_profile(profile_id) $$;
revoke all on function public.lookup_shared_profile(uuid) from public;
grant execute on function public.lookup_shared_profile(uuid) to anon, authenticated;

commit;
