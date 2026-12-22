-- Offene Teams, echte Freundschaften, nichts Persönliches ohne Konto.
-- Läuft nach allen anderen Dateien in diesem Ordner und lässt sich mehrfach
-- ausführen. Zuerst dieses SQL, gleich danach die App ausliefern: Die neue App
-- braucht die Funktionen crew_reports und my_invite_code.
begin;

-- ---------------------------------------------------------------------------
-- 1. Teams ohne Admin: Alle Mitglieder haben dieselbe Rolle. Wer mitspielt,
--    bearbeitet das Team; aus dem Kader nimmt man nur sich selbst und Plätze
--    ohne Konto.

update public.team_members set role = 'player' where role = 'admin';
alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members add constraint team_members_role_check check (role in ('player', 'coach'));

drop trigger if exists guard_member_role on public.team_members;
drop function if exists private.guard_member_role();

-- Die Rolle setzt niemand über die Datenschnittstelle
revoke insert, update on public.team_members from authenticated;
grant insert (team_id, user_id, display_name, number, position) on public.team_members to authenticated;
grant update (number, position, display_name) on public.team_members to authenticated;

-- Wer ein Team erfasst, spielt dort mit, wie alle anderen
drop trigger if exists team_creator_admin on public.teams;
drop function if exists private.team_creator_admin();
create or replace function private.team_creator_joins() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is not null and not coalesce(new.opponent, false) then
    insert into public.team_members (team_id, user_id) values (new.id, new.created_by)
    on conflict (team_id, user_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists team_creator_joins on public.teams;
create trigger team_creator_joins after insert on public.teams for each row execute function private.team_creator_joins();

-- Ein Gegner aus einem fremden Spielplan ist ein richtiges Team, sobald jemand dort spielt
create or replace function private.team_gets_real() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is not null then
    update public.teams set opponent = false where id = new.team_id and opponent;
  end if;
  return new;
end $$;
drop trigger if exists team_gets_real on public.team_members;
create trigger team_gets_real after insert or update of user_id on public.team_members
  for each row execute function private.team_gets_real();
update public.teams t set opponent = false
where t.opponent and exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id is not null);

drop policy if exists "Admins bearbeiten das Team" on public.teams;
drop policy if exists "Mitglieder hinterlegen den Kalender" on public.teams;
drop policy if exists "Mitglieder bearbeiten das Team" on public.teams;
create policy "Mitglieder bearbeiten das Team" on public.teams for update to authenticated
  using (private.plays_for(id)) with check (private.plays_for(id));
grant update (name, label, color, crest_url, calendar_url) on public.teams to authenticated;

drop policy if exists "Kader ergänzen" on public.team_members;
create policy "Kader ergänzen" on public.team_members for insert to authenticated
  with check (user_id is null and display_name is not null and private.plays_for(team_id));
drop policy if exists "Kader bearbeiten" on public.team_members;
create policy "Kader bearbeiten" on public.team_members for update to authenticated
  using (user_id = (select auth.uid()) or (user_id is null and private.plays_for(team_id)))
  with check (user_id = (select auth.uid()) or (user_id is null and private.plays_for(team_id)));
drop policy if exists "Admins räumen den Kader auf" on public.team_members;
drop policy if exists "Plätze ohne Konto entfernen" on public.team_members;
create policy "Plätze ohne Konto entfernen" on public.team_members for delete to authenticated
  using (user_id is null and private.plays_for(team_id));

-- Wappen: alle im Team laden hoch, ersetzen und entfernen
drop policy if exists "Admins laden Wappen hoch" on storage.objects;
drop policy if exists "Admins ersetzen Wappen" on storage.objects;
drop policy if exists "Admins löschen Wappen" on storage.objects;
drop policy if exists "Mitglieder laden ein fehlendes Wappen hoch" on storage.objects;
drop policy if exists "Team sieht eigenes Wappen" on storage.objects;
create policy "Team sieht eigenes Wappen" on storage.objects for select to authenticated
  using (bucket_id = 'team-crests' and private.plays_for((storage.foldername(name))[1]));
drop policy if exists "Team lädt Wappen hoch" on storage.objects;
create policy "Team lädt Wappen hoch" on storage.objects for insert to authenticated
  with check (bucket_id = 'team-crests' and private.plays_for((storage.foldername(name))[1]));
drop policy if exists "Team ersetzt Wappen" on storage.objects;
create policy "Team ersetzt Wappen" on storage.objects for update to authenticated
  using (bucket_id = 'team-crests' and private.plays_for((storage.foldername(name))[1]));
drop policy if exists "Team löscht Wappen" on storage.objects;
create policy "Team löscht Wappen" on storage.objects for delete to authenticated
  using (bucket_id = 'team-crests' and private.plays_for((storage.foldername(name))[1]));

drop function if exists private.team_admin(text);

-- ---------------------------------------------------------------------------
-- 2. Sichtbarkeit. Teamkollegen (private.in_crew) sehen Spiele, Resultate mit
--    Werten und wer spielt. Fotos, Notizen, Kommentare, Check-ins und Zusagen
--    zum Zuschauen sehen nur Freunde (private.is_close).

create or replace function private.is_close(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other = auth.uid()
    or exists (select 1 from public.friendships where user_id = auth.uid() and friend_id = other and status = 'accepted')
$$;
revoke all on function private.is_close(uuid) from public, anon;
grant execute on function private.is_close(uuid) to authenticated;

drop policy if exists "Zusagen der Crew" on public.attendances;
drop policy if exists "Zusagen von Freunden" on public.attendances;
create policy "Zusagen von Freunden" on public.attendances for select to authenticated
  using (private.is_close(user_id) and not private.is_blocked(user_id));
drop policy if exists "Check-ins der Crew" on public.check_ins;
drop policy if exists "Check-ins von Freunden" on public.check_ins;
create policy "Check-ins von Freunden" on public.check_ins for select to authenticated
  using (private.is_close(user_id) and not private.is_blocked(user_id));
drop policy if exists "Kommentare der Crew" on public.comments;
drop policy if exists "Kommentare von Freunden" on public.comments;
create policy "Kommentare von Freunden" on public.comments for select to authenticated
  using (deleted_at is null and private.is_close(author_id) and not private.is_blocked(author_id));
drop policy if exists "Fotos der Crew" on storage.objects;
drop policy if exists "Fotos von Freunden" on storage.objects;
create policy "Fotos von Freunden" on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and private.is_close(((storage.foldername(name))[1])::uuid));

-- Notiz und Foto stehen in derselben Zeile wie das Resultat. Die ganze Zeile
-- lesen darum nur Freunde; für Teamkollegen lässt crew_reports beides weg.
drop policy if exists "Berichte der Crew" on public.reports;
drop policy if exists "Berichte von Freunden" on public.reports;
create policy "Berichte von Freunden" on public.reports for select to authenticated
  using (private.is_close(user_id) and not private.is_blocked(user_id));

create or replace function public.crew_reports()
returns table (user_id uuid, match_id text, at timestamptz, stats jsonb, team_id text,
               note text, photo_path text, result_home int, result_away int, result_note text)
language sql stable security definer set search_path = '' as $$
  select r.user_id, r.match_id, r.at, r.stats, r.team_id,
    case when private.is_close(r.user_id) then r.note end,
    case when private.is_close(r.user_id) then r.photo_path end,
    r.result_home, r.result_away, r.result_note
  from public.reports r
  where r.deleted_at is null and private.in_crew(r.user_id) and not private.is_blocked(r.user_id)
$$;
revoke all on function public.crew_reports() from public, anon;
grant execute on function public.crew_reports() to authenticated;

-- «Gemeinsam» verrät Check-ins und Zusagen: nur unter Freunden
create or replace function public.gemeinsam(other uuid) returns setof text
language sql stable security definer set search_path = '' as $$
  with mine as (
    select match_id from public.reports where user_id = auth.uid() and deleted_at is null
    union select match_id from public.check_ins where user_id = auth.uid()
    union select match_id from public.attendances where user_id = auth.uid()
  ), theirs as (
    select match_id from public.reports where user_id = other and deleted_at is null
    union select match_id from public.check_ins where user_id = other
    union select match_id from public.attendances where user_id = other
  )
  select m.match_id from mine m join theirs t using (match_id)
  where private.is_close(other) and not private.is_blocked(other)
$$;

-- ---------------------------------------------------------------------------
-- 3. Freundschaft nur mit Zustimmung: über den Einladungslink der anderen
--    Person oder über eine Anfrage, die sie annimmt.

-- Schliesst die Freundschaft; nur für die Funktionen unten, nicht für die App
create or replace function private.befriend(other uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or other = auth.uid() or private.is_blocked(other) then
    raise exception 'Freundschaft nicht möglich';
  end if;
  insert into public.friendships (user_id, friend_id, status)
  values (auth.uid(), other, 'accepted'), (other, auth.uid(), 'accepted')
  on conflict (user_id, friend_id) do update set status = 'accepted';
end $$;
revoke all on function private.befriend(uuid) from public, anon, authenticated;

create or replace function public.request_friend(other uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or other = auth.uid() or private.is_blocked(other) then
    raise exception 'Anfrage nicht möglich';
  end if;
  if exists (select 1 from public.friendships where user_id = other and friend_id = auth.uid()) then
    perform private.befriend(other);
    return 'accepted';
  end if;
  insert into public.friendships (user_id, friend_id, status) values (auth.uid(), other, 'pending')
  on conflict do nothing;
  return 'pending';
end $$;

create or replace function public.answer_friend(other uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.friendships where user_id = other and friend_id = auth.uid() and status = 'pending') then
    raise exception 'Keine offene Anfrage';
  end if;
  if accept then
    perform private.befriend(other);
  else
    delete from public.friendships where user_id = other and friend_id = auth.uid();
  end if;
end $$;

drop function if exists public.add_friend(uuid);

-- Lange Codes, die sich nicht durchprobieren lassen. Die bisherigen mit sechs
-- Zeichen waren für alle Angemeldeten lesbar und werden ersetzt; bereits
-- verschickte Einladungslinks gelten danach nicht mehr.
alter table public.profiles alter column invite_code
  set default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
update public.profiles set invite_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
where length(invite_code) < 12;

-- Den eigenen Code liest nur die Person selbst
revoke select on public.profiles from anon, authenticated;
grant select (id, name, initials, avatar_url, visibility, lang) on public.profiles to authenticated;
create or replace function public.my_invite_code() returns text
language sql stable security definer set search_path = '' as $$
  select invite_code from public.profiles where id = auth.uid()
$$;
revoke all on function public.my_invite_code() from public, anon;
grant execute on function public.my_invite_code() to authenticated;

-- Einladung annehmen: nur mit dem Code, nicht mehr mit der Konto-ID
create or replace function public.accept_invite(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inviter uuid;
begin
  select id into inviter from public.profiles where invite_code = lower(code);
  if inviter is null then raise exception 'Einladung ungültig'; end if;
  if inviter <> auth.uid() then perform private.befriend(inviter); end if;
  return inviter;
end $$;

-- Vorschau des Links: nur mit dem Code und ohne Konto-ID
drop function if exists public.invite_preview(text);
create function public.invite_preview(code text)
returns table (name text, initials text, avatar_url text, friends int,
               next_match text, next_start timestamptz, next_home text, next_away text, next_venue text)
language sql stable security definer set search_path = '' as $$
  select p.name, p.initials, p.avatar_url,
    (select count(*)::int from public.friendships f where f.user_id = p.id and f.status = 'accepted'),
    n.id, n.start_at, n.home, n.away, n.venue
  from public.profiles p
  left join lateral (
    select m.id, m.start_at,
      h.name || coalesce(' ' || h.label, '') as home, a.name || coalesce(' ' || a.label, '') as away,
      v.name || ', ' || v.city as venue
    from public.matches m
    join public.teams h on h.id = m.home_team_id
    join public.teams a on a.id = m.away_team_id
    join public.venues v on v.id = m.venue_id
    where m.start_at > now()
      and exists (select 1 from public.team_members t where t.user_id = p.id and t.team_id in (m.home_team_id, m.away_team_id))
    order by m.start_at limit 1
  ) n on true
  where p.invite_code = lower(code)
$$;
revoke all on function public.invite_preview(text) from public;
grant execute on function public.invite_preview(text) to anon, authenticated;

-- Wer einem freien Kaderplatz folgte, wird nicht mehr von selbst befreundet:
-- Die Person bekommt beim Übernehmen eine Anfrage.
create or replace function public.join_team(code text, spot uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  team text;
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  select id into team from public.teams where invite_code = lower(code) or id = code;
  if team is null then raise exception 'Link ungültig'; end if;
  if spot is not null and exists (select 1 from public.team_members where id = spot and team_id = team and user_id is null) then
    delete from public.team_members where team_id = team and user_id = me and id <> spot;
    update public.team_members set user_id = me where id = spot;
    insert into public.friendships (user_id, friend_id, status)
    select f.user_id, me, 'pending' from public.spot_follows f
    where f.spot_id = spot and f.user_id <> me and not private.is_blocked(f.user_id)
      and not exists (select 1 from public.friendships x where x.user_id = me and x.friend_id = f.user_id)
    on conflict (user_id, friend_id) do nothing;
    delete from public.spot_follows where spot_id = spot;
  else
    insert into public.team_members (team_id, user_id) values (team, me) on conflict (team_id, user_id) do nothing;
  end if;
  return team;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Ohne Konto: nur was eine geteilte Spielseite zeigt. Wer etwas erfasst
--    hat, Kalender-Links und Team-Codes bleiben verborgen. Neue Spalten sind
--    für Gäste gesperrt, bis man sie hier freigibt.
revoke select on public.venues, public.leagues, public.teams, public.matches from anon;
grant select (id, name, city, canton, country, kind, lat, lng, approx) on public.venues to anon;
grant select (id, sport, name, display_name, country) on public.leagues to anon;
grant select (id, name, label, league_id, venue_id, opponent, crest_url, color) on public.teams to anon;
grant select (id, league_id, home_team_id, away_team_id, venue_id, start_at, kind,
              result_home, result_away, result_note, result_status) on public.matches to anon;

-- Diese Funktionen braucht nur, wer angemeldet ist
revoke all on function public.search(text), public.player_streak(uuid), public.feed(timestamptz, int) from public, anon;
grant execute on function public.search(text), public.player_streak(uuid), public.feed(timestamptz, int) to authenticated;

commit;
notify pgrst, 'reload schema';
