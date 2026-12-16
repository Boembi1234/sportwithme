-- Build-Spec Phase 2: Kader, Team-Links, Freundesanfragen, Suche, Statistik-Views,
-- Spieler des Spiels, Wappen. Läuft nach build-spec.sql und lässt sich mehrfach ausführen.

-- ---------------------------------------------------------------------------
-- Freundschaften mit Anfrage: eine Zeile (ich → du, pending) bis zur Antwort.
-- Bestehende Freundschaften gelten als angenommen.
alter table public.friendships
  add column if not exists status text not null default 'accepted' check (status in ('pending', 'accepted'));

create or replace function private.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships where user_id = auth.uid() and friend_id = other and status = 'accepted')
$$;

create or replace function private.in_crew(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other = auth.uid()
    or exists (select 1 from public.friendships where user_id = auth.uid() and friend_id = other and status = 'accepted')
    or exists (select 1 from public.team_members a join public.team_members b on a.team_id = b.team_id
               where a.user_id = auth.uid() and b.user_id = other)
$$;

-- Einladungslinks machen sofort Freunde; eine offene Anfrage wird dabei angenommen
create or replace function public.add_friend(other uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or other = auth.uid() or private.is_blocked(other) then
    raise exception 'Freundschaft nicht möglich';
  end if;
  insert into public.friendships (user_id, friend_id, status)
  values (auth.uid(), other, 'accepted'), (other, auth.uid(), 'accepted')
  on conflict (user_id, friend_id) do update set status = 'going';
end $$;

-- Anfrage stellen; hat die andere Person schon angefragt, gilt die Freundschaft
create or replace function public.request_friend(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or other = auth.uid() or private.is_blocked(other) then
    raise exception 'Anfrage nicht möglich';
  end if;
  if exists (select 1 from public.friendships where user_id = other and friend_id = auth.uid()) then
    perform public.add_friend(other);
    return 'accepted';
  end if;
  insert into public.friendships (user_id, friend_id, status) values (auth.uid(), other, 'pending')
  on conflict do nothing;
  return 'pending';
end $$;

-- Anfrage beantworten
create or replace function public.answer_friend(other uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.friendships where user_id = other and friend_id = auth.uid() and status = 'pending') then
    raise exception 'Keine offene Anfrage';
  end if;
  if accept then
    perform public.add_friend(other);
  else
    delete from public.friendships where user_id = other and friend_id = auth.uid();
  end if;
end $$;
revoke all on function public.request_friend(uuid), public.answer_friend(uuid, boolean) from public, anon;
grant execute on function public.request_friend(uuid), public.answer_friend(uuid, boolean) to authenticated;

-- Freunde zählen nur, wenn angenommen
create or replace function public.invite_preview(code text)
returns table (user_id uuid, name text, initials text, avatar_url text, friends int,
               next_match text, next_start timestamptz, next_home text, next_away text, next_venue text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.initials, p.avatar_url,
    (select count(*)::int from public.friendships f where f.user_id = p.id and f.status = 'accepted'),
    n.id, n.start_at, n.home, n.away, n.venue
  from public.profiles p
  left join lateral (
    select m.id, m.start_at, h.name as home, a.name as away, v.name || ', ' || v.city as venue
    from public.matches m
    join public.teams h on h.id = m.home_team_id
    join public.teams a on a.id = m.away_team_id
    join public.venues v on v.id = m.venue_id
    where m.start_at > now()
      and exists (select 1 from public.team_members t where t.user_id = p.id and t.team_id in (m.home_team_id, m.away_team_id))
    order by m.start_at limit 1
  ) n on true
  where p.invite_code = lower(code) or p.id::text = lower(code)
$$;

-- ---------------------------------------------------------------------------
-- Teams: Admin, Link-Code, Wappen und Farbe
alter table public.teams add column if not exists invite_code text unique
  default lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
update public.teams set invite_code = lower(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)) where invite_code is null;

create or replace function private.team_admin(team text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teams t where t.id = team and (t.created_by = auth.uid() or t.club_admin_id = auth.uid()))
    or exists (select 1 from public.team_members m where m.team_id = team and m.user_id = auth.uid() and m.role = 'admin')
$$;

-- Wer ein Team erfasst, wird Admin im Kader
create or replace function private.team_creator_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is not null and not coalesce(new.opponent, false) then
    insert into public.team_members (team_id, user_id, role) values (new.id, new.created_by, 'admin')
    on conflict (team_id, user_id) do update set role = 'admin';
  end if;
  return new;
end $$;
drop trigger if exists team_creator_admin on public.teams;
create trigger team_creator_admin after insert on public.teams for each row execute function private.team_creator_admin();

drop policy if exists "Admins bearbeiten das Team" on public.teams;
create policy "Admins bearbeiten das Team" on public.teams for update to authenticated
  using (private.team_admin(id)) with check (private.team_admin(id));

-- Kader: Spieler und Admins tragen Namen ein; Admins bearbeiten alles, alle ihre eigene Zeile
drop policy if exists "Kader ergänzen" on public.team_members;
create policy "Kader ergänzen" on public.team_members for insert to authenticated
  with check (user_id is null and display_name is not null and (private.plays_for(team_id) or private.team_admin(team_id)));
drop policy if exists "Kader bearbeiten" on public.team_members;
create policy "Kader bearbeiten" on public.team_members for update to authenticated
  using (private.team_admin(team_id) or user_id = (select auth.uid()) or (user_id is null and private.plays_for(team_id)))
  with check (private.team_admin(team_id) or user_id = (select auth.uid()) or (user_id is null and private.plays_for(team_id)));
drop policy if exists "Admins räumen den Kader auf" on public.team_members;
create policy "Admins räumen den Kader auf" on public.team_members for delete to authenticated
  using (private.team_admin(team_id) or (user_id is null and private.plays_for(team_id)));
grant update (number, position, display_name, role) on public.team_members to authenticated;
-- Die Rolle setzen nur Admins
create or replace function private.guard_member_role() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not private.team_admin(new.team_id) then
    raise exception 'Nur Admins ändern Rollen';
  end if;
  return new;
end $$;
drop trigger if exists guard_member_role on public.team_members;
create trigger guard_member_role before update on public.team_members for each row execute function private.guard_member_role();

-- Einem Kaderplatz folgen: wie einer Person, bevor sie selbst dabei ist
create table if not exists public.spot_follows (
  spot_id uuid not null references public.team_members(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (spot_id, user_id)
);
alter table public.spot_follows enable row level security;
drop policy if exists "Eigene Kader-Follows" on public.spot_follows;
create policy "Eigene Kader-Follows" on public.spot_follows for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, delete on public.spot_follows to authenticated;

-- Vorschau eines Team-Links, auch ohne Konto
create or replace function public.team_preview(code text)
returns table (team_id text, name text, label text, league text, sport text, crest_url text, color text,
               roster int, claimed int, spot_name text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.label, coalesce(l.display_name, l.name), l.sport, t.crest_url, t.color,
    (select count(*)::int from public.team_members m where m.team_id = t.id),
    (select count(*)::int from public.team_members m where m.team_id = t.id and m.user_id is not null),
    null::text
  from public.teams t join public.leagues l on l.id = t.league_id
  where t.invite_code = lower(code) or t.id = code
  limit 1
$$;
grant execute on function public.team_preview(text) to anon, authenticated;

-- Team-Link einlösen: beitreten und, falls angegeben, einen Kaderplatz übernehmen.
-- Wer dem Platz folgte, wird mit der Person befreundet.
create or replace function public.join_team(code text, spot uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  team text;
  me uuid := auth.uid();
  follower uuid;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  select id into team from public.teams where invite_code = lower(code) or id = code;
  if team is null then raise exception 'Link ungültig'; end if;
  if spot is not null and exists (select 1 from public.team_members where id = spot and team_id = team and user_id is null) then
    delete from public.team_members where team_id = team and user_id = me and id <> spot;
    update public.team_members set user_id = me where id = spot;
    for follower in select f.user_id from public.spot_follows f where f.spot_id = spot and f.user_id <> me loop
      insert into public.friendships (user_id, friend_id, status)
      values (me, follower, 'accepted'), (follower, me, 'accepted')
      on conflict (user_id, friend_id) do update set status = 'going';
    end loop;
    delete from public.spot_follows where spot_id = spot;
  else
    insert into public.team_members (team_id, user_id) values (team, me) on conflict (team_id, user_id) do nothing;
  end if;
  return team;
end $$;
revoke all on function public.join_team(text, uuid) from public, anon;
grant execute on function public.join_team(text, uuid) to authenticated;

-- Vorschau für /t/<code>
create or replace function public.og_info(path text) returns table (title text, description text)
language plpgsql stable security definer set search_path = '' as $$
declare
  parts text[] := string_to_array(trim(both '/' from path), '/');
  kind text := parts[1];
  key text := parts[2];
begin
  if kind = 'spiel' then
    return query
      select h.name || ' gegen ' || a.name ||
               coalesce(' ' || m.result_home || ':' || m.result_away, ''),
             to_char(m.start_at at time zone 'Europe/Zurich', 'DD.MM.YYYY, HH24:MI') || ', ' || v.name || ', ' || v.city ||
               '. Komm mit und sammle die Halle auf Sportwithme.'
      from public.matches m
      join public.teams h on h.id = m.home_team_id
      join public.teams a on a.id = m.away_team_id
      join public.venues v on v.id = m.venue_id
      where m.id = key;
  elsif kind = 'i' then
    return query
      select p.name || ' lädt dich zu Sportwithme ein',
             'Sieh, wann deine Freunde spielen und wie es lief.'
      from public.profiles p where p.invite_code = lower(key);
  elsif kind in ('team', 't') then
    return query
      select 'Wir sind mit ' || t.name || coalesce(' ' || t.label, '') || ' auf Sportwithme',
             coalesce(l.display_name, l.name) || '. Spiele, Resultate und wer dabei ist.'
      from public.teams t join public.leagues l on l.id = t.league_id
      where t.id = key or t.invite_code = lower(key)
      limit 1;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Suche nach Personen, Teams und Vereinen (Trigramme)
create index if not exists profiles_name_trgm on public.profiles using gin (name gin_trgm_ops);
create index if not exists teams_name_trgm on public.teams using gin (name gin_trgm_ops);

create or replace function public.search(q text)
returns table (kind text, id text, title text, subtitle text, sport text, status text)
language sql stable security definer set search_path = '' as $$
  with term as (select trim(q) as t)
  (select 'person', p.id::text, p.name, null::text, null::text,
     case
       when exists (select 1 from public.friendships f where f.user_id = auth.uid() and f.friend_id = p.id and f.status = 'accepted') then 'friend'
       when exists (select 1 from public.friendships f where f.user_id = auth.uid() and f.friend_id = p.id) then 'requested'
       when exists (select 1 from public.friendships f where f.user_id = p.id and f.friend_id = auth.uid()) then 'incoming'
       else 'none' end
   from public.profiles p, term
   where length(term.t) >= 2 and p.id <> auth.uid() and not private.is_blocked(p.id)
     and (p.visibility = 'public' or private.in_crew(p.id) or exists (select 1 from public.friendships f where f.user_id = auth.uid() and f.friend_id = p.id))
     and (p.name ilike '%' || term.t || '%' or public.similarity(p.name, term.t) > 0.3)
   order by public.similarity(p.name, term.t) desc limit 10)
  union all
  (select 'team', t.id, t.name || coalesce(' ' || t.label, ''), coalesce(l.display_name, l.name), l.sport,
     case when exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id = auth.uid()) then 'member' else 'none' end
   from public.teams t join public.leagues l on l.id = t.league_id, term
   where length(term.t) >= 2 and not t.opponent
     and (t.name ilike '%' || term.t || '%' or public.similarity(t.name, term.t) > 0.3)
   order by public.similarity(t.name, term.t) desc limit 15)
  union all
  (select 'club', min(t.name), t.name, count(*)::text || ' Teams', null::text, 'none'
   from public.teams t, term
   where length(term.t) >= 2 and (t.name ilike '%' || term.t || '%' or public.similarity(t.name, term.t) > 0.3)
   group by t.name having count(*) > 1
   limit 5)
$$;
grant execute on function public.search(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Statistik. Saison: 1. August bis 31. Juli.
create or replace function private.season_of(at timestamptz) returns text
language sql immutable set search_path = '' as $$
  select case when extract(month from at at time zone 'Europe/Zurich') >= 8
    then extract(year from at at time zone 'Europe/Zurich')::int || '/' || lpad(((extract(year from at at time zone 'Europe/Zurich')::int + 1) % 100)::text, 2, '0')
    else (extract(year from at at time zone 'Europe/Zurich')::int - 1) || '/' || lpad((extract(year from at at time zone 'Europe/Zurich')::int % 100)::text, 2, '0')
  end
$$;

-- Pro Person, Team, Saison und Sportart: Spiele und summierte Werte
create or replace view public.player_stats with (security_invoker = true) as
  with played as (
    select r.user_id, tm.team_id, private.season_of(m.start_at) as season, l.sport, r.stats
    from public.reports r
    join public.matches m on m.id = r.match_id
    join public.leagues l on l.id = m.league_id
    join public.team_members tm on tm.user_id = r.user_id and tm.team_id in (m.home_team_id, m.away_team_id)
    where r.deleted_at is null
  ),
  sums as (
    select user_id, team_id, season, sport, e.key, sum(e.value::numeric) as total
    from played cross join lateral jsonb_each_text(played.stats) e
    group by user_id, team_id, season, sport, e.key
  )
  select p.user_id, p.team_id, p.season, p.sport, count(*)::int as games,
    coalesce((select jsonb_object_agg(s.key, s.total) from sums s
              where s.user_id = p.user_id and s.team_id = p.team_id and s.season = p.season and s.sport = p.sport), '{}'::jsonb) as totals
  from played p
  group by p.user_id, p.team_id, p.season, p.sport;
grant select on public.player_stats to authenticated;

-- Spiele der eigenen Teams in Folge mit Bericht; ohne Resultat abgesagte zählen nicht
create or replace function public.player_streak(uid uuid) returns int
language plpgsql stable security definer set search_path = '' as $$
declare
  streak int := 0;
  game record;
begin
  if not (uid = auth.uid() or private.in_crew(uid)) then return 0; end if;
  for game in
    select m.id, m.result_home,
      exists (select 1 from public.reports r where r.match_id = m.id and r.user_id = uid and r.deleted_at is null) as played
    from public.matches m
    where m.start_at < now() - interval '3 hours'
      and exists (select 1 from public.team_members t where t.user_id = uid and t.team_id in (m.home_team_id, m.away_team_id))
    order by m.start_at desc
  loop
    if game.played then streak := streak + 1;
    elsif game.result_home is null then continue;
    else exit;
    end if;
  end loop;
  return streak;
end $$;
grant execute on function public.player_streak(uuid) to authenticated;

-- Tabelle pro Liga und Saison aus erfassten Resultaten
create or replace view public.league_standings with (security_invoker = true) as
  with games as (
    select m.league_id, private.season_of(m.start_at) as season, l.sport, m.home_team_id as team, m.result_home as gf, m.result_away as ga, m.result_note as note
    from public.matches m join public.leagues l on l.id = m.league_id
    where m.result_home is not null and m.kind = 'league'
    union all
    select m.league_id, private.season_of(m.start_at), l.sport, m.away_team_id, m.result_away, m.result_home, m.result_note
    from public.matches m join public.leagues l on l.id = m.league_id
    where m.result_home is not null and m.kind = 'league'
  )
  select league_id, season, team as team_id, count(*)::int as played,
    count(*) filter (where gf > ga)::int as won,
    count(*) filter (where gf = ga)::int as drawn,
    count(*) filter (where gf < ga)::int as lost,
    sum(gf)::int as goals_for, sum(ga)::int as goals_against,
    sum(case
      when sport in ('unihockey', 'eishockey') then
        case when gf > ga and coalesce(note, '') = '' then 3 when gf > ga then 2 when gf < ga and coalesce(note, '') <> '' then 1 else 0 end
      when sport = 'fussball' then case when gf > ga then 3 when gf = ga then 1 else 0 end
      when sport = 'handball' then case when gf > ga then 2 when gf = ga then 1 else 0 end
      when sport = 'volleyball' then
        case when gf = 3 and ga <= 1 then 3 when gf = 3 then 2 when ga = 3 and gf = 2 then 1 else 0 end
      else 0 end)::int as points
  from games group by league_id, season, team;
grant select on public.league_standings to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Spieler des Spiels: Teamkollegen stimmen bis 24 Stunden nach Spielende ab,
-- je eine Stimme, nicht für sich selbst (Check in der Tabelle)
drop policy if exists "Selbst abstimmen" on public.potm_votes;
create policy "Selbst abstimmen" on public.potm_votes for insert to authenticated
  with check (
    voter_id = (select auth.uid())
    and nominee_id <> voter_id
    and exists (
      select 1 from public.matches m
      join public.team_members a on a.user_id = voter_id and a.team_id in (m.home_team_id, m.away_team_id)
      join public.team_members b on b.user_id = nominee_id and b.team_id = a.team_id
      where m.id = match_id
        and (m.result_home is not null or exists (select 1 from public.reports r where r.match_id = m.id))
        and now() between m.start_at + interval '1 hour' and m.start_at + interval '27 hours'
    )
  );
drop policy if exists "Eigene Stimme ändern" on public.potm_votes;
create policy "Eigene Stimme ändern" on public.potm_votes for delete to authenticated using (voter_id = (select auth.uid()));
grant select, insert, delete on public.potm_votes to authenticated;

-- ---------------------------------------------------------------------------
-- Wappen: Admins laden unter team-crests/<team_id>/ hoch
drop policy if exists "Admins laden Wappen hoch" on storage.objects;
create policy "Admins laden Wappen hoch" on storage.objects for insert to authenticated
  with check (bucket_id = 'team-crests' and private.team_admin((storage.foldername(name))[1]));
drop policy if exists "Admins ersetzen Wappen" on storage.objects;
create policy "Admins ersetzen Wappen" on storage.objects for update to authenticated
  using (bucket_id = 'team-crests' and private.team_admin((storage.foldername(name))[1]));
drop policy if exists "Admins löschen Wappen" on storage.objects;
create policy "Admins löschen Wappen" on storage.objects for delete to authenticated
  using (bucket_id = 'team-crests' and private.team_admin((storage.foldername(name))[1]));

-- Bestehende Teams: wer sie erfasst hat und mitspielt, wird Admin
update public.team_members m set role = 'admin'
from public.teams t where t.id = m.team_id and t.created_by = m.user_id and m.role <> 'admin';

-- 2.11 Abmachungen von Freunden sehen und beitreten
drop policy if exists "Abmachungen sehen" on public.meetups;
create policy "Abmachungen sehen" on public.meetups for select to authenticated
  using (from_user_id = (select auth.uid()) or private.in_meetup(from_user_id, match_id) or private.is_friend(from_user_id));

create or replace function public.join_meetup(organizer uuid, match text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_friend(organizer) then
    raise exception 'Nur Abmachungen von Freunden';
  end if;
  if not exists (select 1 from public.meetups where from_user_id = organizer and match_id = match) then
    raise exception 'Abmachung nicht gefunden';
  end if;
  insert into public.invitations (from_user_id, to_user_id, match_id, status)
  values (organizer, auth.uid(), match, 'going')
  on conflict (from_user_id, to_user_id, match_id) do update set status = 'going';
  insert into public.attendances (user_id, match_id) values (auth.uid(), match) on conflict do nothing;
end $$;
revoke all on function public.join_meetup(uuid, text) from public, anon;
grant execute on function public.join_meetup(uuid, text) to authenticated;
