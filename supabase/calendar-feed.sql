-- Kalender-Abo: ein geheimer Link pro Person, den der Handy-Kalender
-- regelmässig abruft. Er liefert die eigenen Spiele (spielen) und die
-- Spiele, bei denen man zuschaut (zugesagt oder eingecheckt).

-- Der alte Schlüssel lag in profiles und war damit für alle Angemeldeten
-- lesbar. Er war nie in Gebrauch und fällt weg.
drop function if exists public.rotate_calendar_token();
alter table public.profiles drop column if exists calendar_token;

create table if not exists public.calendar_feeds (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.calendar_feeds enable row level security;
-- Kein Zugriff über die Tabelle; nur über die Funktionen unten
revoke all on public.calendar_feeds from anon, authenticated;

-- Eigenen Link holen; beim ersten Mal anlegen, mit «neu» ersetzen
create or replace function public.my_calendar_token(renew boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  result uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  insert into public.calendar_feeds (user_id) values (auth.uid())
    on conflict (user_id) do update set token = case when renew then gen_random_uuid() else public.calendar_feeds.token end
    returning token into result;
  return result;
end $$;
revoke all on function public.my_calendar_token(boolean) from public, anon;
grant execute on function public.my_calendar_token(boolean) to authenticated;

-- Termine zum Link: 60 Tage zurück bis ein Jahr voraus. Ohne gültigen Link leer.
create or replace function public.calendar_feed(token uuid)
returns table (match_id text, start_at timestamptz, home text, away text, venue text, city text, approx boolean, sport text, league text, role text)
language sql stable security definer set search_path = '' as $$
  with me as (select f.user_id from public.calendar_feeds f where f.token = calendar_feed.token),
  my_teams as (select tm.team_id from public.team_members tm join me on tm.user_id = me.user_id),
  games as (
    select m.*,
      case
        when m.home_team_id in (select team_id from my_teams) or m.away_team_id in (select team_id from my_teams)
          or exists (select 1 from public.match_players p join me on p.user_id = me.user_id where p.match_id = m.id) then 'play'
        when exists (select 1 from public.attendances a join me on a.user_id = me.user_id where a.match_id = m.id)
          or exists (select 1 from public.check_ins c join me on c.user_id = me.user_id where c.match_id = m.id) then 'watch'
      end as role
    from public.matches m
    where m.start_at between now() - interval '60 days' and now() + interval '365 days'
  )
  select g.id, g.start_at,
    trim(h.name || ' ' || coalesce(h.label, '')), trim(a.name || ' ' || coalesce(a.label, '')),
    v.name, v.city, coalesce(v.approx, false), l.sport, coalesce(l.display_name, l.name), g.role
  from games g
  join public.teams h on h.id = g.home_team_id
  join public.teams a on a.id = g.away_team_id
  left join public.venues v on v.id = g.venue_id
  join public.leagues l on l.id = g.league_id
  where g.role is not null
  order by g.start_at
$$;
revoke all on function public.calendar_feed(uuid) from public;
grant execute on function public.calendar_feed(uuid) to anon, authenticated;
