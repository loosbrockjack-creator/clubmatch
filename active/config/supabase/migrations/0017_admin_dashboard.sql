-- Owner dashboard: a true "last seen", and reports that can be marked handled.
-- Paste into the Supabase SQL editor. Safe to run more than once.

-- last_sign_in_at only moves when someone enters a sign-in code, and a session
-- lasts for months. The session row is refreshed about hourly while the site is
-- open, so its newest timestamp is when the student was really last here.
-- Server only: students can't call it.
create or replace function public.admin_last_seen()
returns table (user_id uuid, last_seen timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.user_id, max(greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc'))
  from auth.sessions s
  group by s.user_id
  order by s.user_id;
$$;

revoke execute on function public.admin_last_seen() from public, anon, authenticated;
grant execute on function public.admin_last_seen() to service_role;

-- Null means the report is still open.
alter table public.reports add column if not exists resolved_at timestamptz;

-- Lets the app see the new function and column right away.
notify pgrst, 'reload schema';

-- Proof it works: how many students have a last seen date.
select count(*) as students_with_last_seen from public.admin_last_seen();
