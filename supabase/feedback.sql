-- Testphase: Rückmeldungen aus der App und Nutzungstage für eine einfache Auswertung.
-- Beides schreiben nur angemeldete Personen, und nur für sich selbst.
-- Lesen kann es niemand über die App; ausgewertet wird im Supabase-Dashboard.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  screen text check (char_length(screen) <= 40),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
drop policy if exists "Eigenes Feedback senden" on public.feedback;
create policy "Eigenes Feedback senden" on public.feedback
  for insert to authenticated with check (user_id = (select auth.uid()));

-- Ein Eintrag pro Person und Tag, an dem sie die App geöffnet hat
create table if not exists public.usage_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'Europe/Zurich')::date,
  primary key (user_id, day)
);
alter table public.usage_days enable row level security;
drop policy if exists "Eigenen Nutzungstag melden" on public.usage_days;
create policy "Eigenen Nutzungstag melden" on public.usage_days
  for insert to authenticated with check (user_id = (select auth.uid()) and day = (now() at time zone 'Europe/Zurich')::date);

-- Auswertung pro Person (nur im Dashboard, für Rollen der App gesperrt)
create or replace view private.test_usage as
select
  p.id,
  p.name,
  (select count(*) from public.usage_days u where u.user_id = p.id) as days_active,
  (select max(day) from public.usage_days u where u.user_id = p.id) as last_day,
  (select count(*) from public.reports r where r.user_id = p.id) as reports,
  (select count(*) from public.check_ins c where c.user_id = p.id) as check_ins,
  (select count(*) from public.attendances a where a.user_id = p.id) as going,
  (select count(*) from public.feedback f where f.user_id = p.id) as feedback
from public.profiles p;

-- Auswertung bleibt im Dashboard
revoke all on private.test_usage from public, anon, authenticated;

-- Nur schreiben, nicht lesen
grant insert (body, screen) on public.feedback to authenticated;
grant insert on public.usage_days to authenticated;
