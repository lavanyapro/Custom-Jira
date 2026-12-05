-- Custom Jira — Supabase schema
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run: it only creates what is missing and replaces functions/policies.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1) WHO MAY USE THE TRACKER
--    Only signed-in users whose e-mail ends with one of these domains can read
--    or write anything. CHANGE 'your-company.com' to your real domain(s) before
--    running, e.g. array['neonatal-co.com', 'neonatal-co.de'].
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.is_team_member()
returns boolean
language sql
stable
as $$
  select coalesce(
    split_part(lower(auth.jwt() ->> 'email'), '@', 2) = any (array['your-company.com']),
    false
  );
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2) TABLES
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.teams (
  id    text primary key default gen_random_uuid()::text,
  name  text not null,
  color text not null default '#0d9488'
);

create table if not exists public.members (
  id      text primary key,             -- = auth.users.id
  name    text not null,
  email   text not null,
  team_id text references public.teams(id) on delete set null,
  title   text
);

create table if not exists public.projects (
  id          text primary key default gen_random_uuid()::text,
  key         text not null unique check (key ~ '^[A-Z][A-Z0-9]{1,9}$'),
  name        text not null,
  team_id     text references public.teams(id) on delete set null,
  lead_id     text references public.members(id) on delete set null,
  description text not null default '',
  components  text[] not null default '{}',
  next_number integer not null default 1
);

create table if not exists public.sprints (
  id           text primary key default gen_random_uuid()::text,
  project_id   text not null references public.projects(id) on delete cascade,
  name         text not null,
  goal         text not null default '',
  state        text not null default 'future' check (state in ('future', 'active', 'closed')),
  start_date   timestamptz,
  end_date     timestamptz,
  completed_at timestamptz
);

create table if not exists public.releases (
  id           text primary key default gen_random_uuid()::text,
  project_id   text not null references public.projects(id) on delete cascade,
  name         text not null,
  kind         text not null default 'release' check (kind in ('release', 'regulatory', 'milestone')),
  description  text not null default '',
  start_date   date,
  release_date date,
  released     boolean not null default false
);

create table if not exists public.issues (
  id                      text primary key default gen_random_uuid()::text,
  key                     text not null unique,
  project_id              text not null references public.projects(id) on delete cascade,
  type                    text not null check (type in ('Epic', 'Story', 'Task', 'Bug', 'Sub-task')),
  summary                 text not null check (length(summary) between 1 and 255),
  description             text not null default '',
  status                  text not null default 'todo' check (status in ('todo', 'inprogress', 'review', 'blocked', 'done')),
  resolution              text check (resolution in ('Done', 'Won''t Do', 'Duplicate', 'Cannot Reproduce')),
  priority                text not null default 'Medium' check (priority in ('Highest', 'High', 'Medium', 'Low', 'Lowest')),
  assignee_id             text references public.members(id) on delete set null,
  reporter_id             text references public.members(id) on delete set null,
  team_id                 text references public.teams(id) on delete set null,
  labels                  text[] not null default '{}',
  components              text[] not null default '{}',
  story_points            numeric(5, 1),
  sprint_id               text references public.sprints(id) on delete set null,
  past_sprint_ids         text[] not null default '{}',
  fix_version_id          text references public.releases(id) on delete set null,
  parent_id               text references public.issues(id) on delete set null,
  due_date                date,
  start_date              date,
  original_estimate_hours numeric(7, 1),
  environment             text not null default '',
  flagged                 boolean not null default false,
  rank                    double precision not null default 0,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  status_changed_at       timestamptz not null default now(),
  in_progress_at          timestamptz,
  resolved_at             timestamptz
);
create index if not exists issues_project_idx on public.issues(project_id);
create index if not exists issues_sprint_idx on public.issues(sprint_id);

create table if not exists public.comments (
  id         text primary key default gen_random_uuid()::text,
  issue_id   text not null references public.issues(id) on delete cascade,
  author_id  text references public.members(id) on delete set null,
  body       text not null,
  created_at timestamptz not null default now()
);
create index if not exists comments_issue_idx on public.comments(issue_id);

create table if not exists public.issue_history (
  id         text primary key default gen_random_uuid()::text,
  issue_id   text not null references public.issues(id) on delete cascade,
  actor_id   text references public.members(id) on delete set null,
  field      text not null,
  from_value text,
  to_value   text,
  created_at timestamptz not null default now()
);
create index if not exists history_issue_idx on public.issue_history(issue_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3) ISSUE KEYS (PROJ-1, PROJ-2 …) — atomic counter per project
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.next_issue_number(p_project text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  if not public.is_team_member() then
    raise exception 'not allowed';
  end if;
  update public.projects set next_number = next_number + 1
   where id = p_project
   returning next_number - 1 into n;
  if n is null then
    raise exception 'project % not found', p_project;
  end if;
  return n;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4) ROW-LEVEL SECURITY — team members (see step 1) have full access
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['teams', 'members', 'projects', 'sprints', 'releases', 'issues', 'comments', 'issue_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "team members full access" on public.%I', t);
    execute format(
      'create policy "team members full access" on public.%I for all to authenticated using (public.is_team_member()) with check (public.is_team_member())',
      t
    );
  end loop;
end $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5) REALTIME — everyone's screen updates when someone edits a ticket
-- ─────────────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['teams', 'members', 'projects', 'sprints', 'releases', 'issues', 'comments', 'issue_history'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
