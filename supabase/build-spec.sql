-- Ausbau nach der Build-Spec: das Datenmodell für alle drei Phasen.
-- Abweichungen vom Entwurf, passend zum echten Schema:
--   * `invitations` sind hier Einladungen zu Spielen. Der Freundes-Kurzlink
--     /i/:code hängt darum als `invite_code` am Profil.
--   * Konto löschen läuft über die Funktion delete_my_account() statt über
--     eine Edge Function; das Ergebnis ist dasselbe.
-- Idempotent: lässt sich mehrfach ausführen.

create extension if not exists pg_trgm;

-- Profile
alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists visibility text not null default 'crew' check (visibility in ('crew', 'public')),
  add column if not exists lang text not null default 'de',
  add column if not exists calendar_token uuid not null default gen_random_uuid(),
  add column if not exists is_admin boolean not null default false,
  add column if not exists invite_code text unique default lower(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
update public.profiles set invite_code = lower(substr(md5(random()::text || id::text), 1, 6)) where invite_code is null;
alter table public.profiles alter column invite_code set not null;
-- Nur diese Felder ändert man selbst; Admin-Recht und Kalender-Schlüssel nicht
revoke update on public.profiles from authenticated;
grant update (name, initials, avatar_url, visibility, lang) on public.profiles to authenticated;

-- Teams und Kader
alter table public.teams
  add column if not exists crest_url text,
  add column if not exists color text,
  add column if not exists club_admin_id uuid references public.profiles on delete set null;
alter table public.team_members
  add column if not exists id uuid not null default gen_random_uuid(),
  add column if not exists role text not null default 'player' check (role in ('player', 'coach', 'admin')),
  add column if not exists number int,
  add column if not exists position text,
  add column if not exists display_name text;
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'team_members_pkey'
             and pg_get_constraintdef(oid) like '%team_id, user_id%') then
    alter table public.team_members drop constraint team_members_pkey;
    alter table public.team_members add constraint team_members_pkey primary key (id);
    alter table public.team_members add constraint team_members_team_user unique (team_id, user_id);
  end if;
end $$;
-- Offener Kaderplatz: user_id leer, display_name gesetzt
alter table public.team_members alter column user_id drop not null;
alter table public.team_members drop constraint if exists team_members_spot;
alter table public.team_members add constraint team_members_spot check (user_id is not null or display_name is not null);

-- Spiele und Resultate
alter table public.matches
  add column if not exists kind text not null default 'league' check (kind in ('league', 'cup', 'friendly', 'tournament', 'pickup')),
  add column if not exists result_by uuid references public.profiles on delete set null,
  add column if not exists result_status text not null default 'none' check (result_status in ('none', 'reported', 'confirmed'));
-- Bisherige Resultate stammen aus Verbandsdaten: bestätigt
update public.matches set result_status = 'confirmed' where result_home is not null and result_status = 'none';
alter table public.leagues
  add column if not exists display_name text,
  add column if not exists country text not null default 'CH';
alter table public.leagues drop constraint if exists leagues_sport_check;
alter table public.leagues add constraint leagues_sport_check check (sport in ('unihockey', 'fussball', 'handball', 'volleyball', 'eishockey'));
alter table public.reports add column if not exists deleted_at timestamptz;
grant update (deleted_at) on public.reports to authenticated;
alter table public.team_invites add column if not exists code text unique;

-- Wer gehört zu meiner Crew: ich, Freunde, Teamkollegen
create or replace function private.in_crew(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other = auth.uid()
    or exists (select 1 from public.friendships where user_id = auth.uid() and friend_id = other)
    or exists (select 1 from public.team_members a join public.team_members b on a.team_id = b.team_id
               where a.user_id = auth.uid() and b.user_id = other)
$$;

-- Blockiert, in eine der beiden Richtungen
create table if not exists public.blocks (
  blocker_id uuid references public.profiles on delete cascade,
  blocked_id uuid references public.profiles on delete cascade,
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create or replace function private.is_blocked(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks
                 where (blocker_id = auth.uid() and blocked_id = other) or (blocker_id = other and blocked_id = auth.uid()))
$$;
revoke all on function private.in_crew(uuid), private.is_blocked(uuid) from public, anon;
grant execute on function private.in_crew(uuid), private.is_blocked(uuid) to authenticated;

alter table public.blocks enable row level security;
drop policy if exists "Eigene Sperren" on public.blocks;
create policy "Eigene Sperren" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
drop policy if exists "Sperren setzen" on public.blocks;
create policy "Sperren setzen" on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
drop policy if exists "Sperren aufheben" on public.blocks;
create policy "Sperren aufheben" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));
grant select, insert, delete on public.blocks to authenticated;

-- Blockieren beendet die Freundschaft; eine neue ist dann nicht möglich
create or replace function private.after_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships
  where (user_id = new.blocker_id and friend_id = new.blocked_id) or (user_id = new.blocked_id and friend_id = new.blocker_id);
  return new;
end $$;
drop trigger if exists on_block on public.blocks;
create trigger on_block after insert on public.blocks for each row execute function private.after_block();

create or replace function public.add_friend(other uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or other = auth.uid() or private.is_blocked(other) then
    raise exception 'Freundschaft nicht möglich';
  end if;
  insert into public.friendships (user_id, friend_id)
  values (auth.uid(), other), (other, auth.uid())
  on conflict do nothing;
end $$;

-- Wer heute spielt
create table if not exists public.match_players (
  match_id text references public.matches on delete cascade,
  user_id uuid references public.profiles on delete cascade default auth.uid(),
  team_id text references public.teams on delete set null,
  status text not null check (status in ('plays', 'out', 'maybe')),
  announced_at timestamptz not null default now(),
  primary key (match_id, user_id)
);
alter table public.match_players enable row level security;
drop policy if exists "Crew sieht, wer spielt" on public.match_players;
create policy "Crew sieht, wer spielt" on public.match_players for select to authenticated
  using (private.in_crew(user_id) and not private.is_blocked(user_id));
drop policy if exists "Selbst ansagen" on public.match_players;
create policy "Selbst ansagen" on public.match_players for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.match_players to authenticated;

-- Resultat stimmt nicht: Meldungen mit dem richtigen Stand
create table if not exists public.result_flags (
  match_id text references public.matches on delete cascade,
  user_id uuid references public.profiles on delete cascade default auth.uid(),
  home int not null check (home >= 0),
  away int not null check (away >= 0),
  created_at timestamptz not null default now(),
  primary key (match_id, user_id)
);
alter table public.result_flags enable row level security;
drop policy if exists "Meldungen der Crew" on public.result_flags;
create policy "Meldungen der Crew" on public.result_flags for select to authenticated using (private.in_crew(user_id));
drop policy if exists "Selbst melden" on public.result_flags;
create policy "Selbst melden" on public.result_flags for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.result_flags to authenticated;

-- Das erste Resultat aus einem Bericht gilt, bis andere es korrigieren
create or replace function private.result_from_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.result_home is not null and new.result_away is not null and new.deleted_at is null then
    update public.matches
    set result_home = new.result_home, result_away = new.result_away, result_note = new.result_note,
        result_by = new.user_id, result_status = 'reported'
    where id = new.match_id and result_home is null;
  end if;
  return new;
end $$;
drop trigger if exists on_report_result on public.reports;
create trigger on_report_result after insert or update on public.reports
  for each row execute function private.result_from_report();

-- Zwei gleiche Meldungen, oder die erfassende Person stimmt zu: Resultat korrigieren
create or replace function private.apply_result_flags() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m public.matches;
begin
  select * into m from public.matches where id = new.match_id;
  if m.result_status = 'confirmed' and m.result_by is null then
    return new; -- Verbandsresultat bleibt
  end if;
  if new.user_id = m.result_by
     or (select count(*) from public.result_flags f where f.match_id = new.match_id and f.home = new.home and f.away = new.away) >= 2 then
    update public.matches set result_home = new.home, result_away = new.away, result_status = 'confirmed' where id = new.match_id;
    delete from public.result_flags where match_id = new.match_id;
  end if;
  return new;
end $$;
drop trigger if exists on_result_flag on public.result_flags;
create trigger on_result_flag after insert or update on public.result_flags
  for each row execute function private.apply_result_flags();

-- Kommentare: ein Verlauf pro Spiel
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  match_id text not null references public.matches on delete cascade,
  author_id uuid not null references public.profiles on delete cascade default auth.uid(),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists comments_match on public.comments (match_id, created_at);
alter table public.comments enable row level security;
drop policy if exists "Kommentare der Crew" on public.comments;
create policy "Kommentare der Crew" on public.comments for select to authenticated
  using (deleted_at is null and private.in_crew(author_id) and not private.is_blocked(author_id));
drop policy if exists "Selbst kommentieren" on public.comments;
create policy "Selbst kommentieren" on public.comments for insert to authenticated with check (author_id = (select auth.uid()));
drop policy if exists "Eigenen Kommentar löschen" on public.comments;
create policy "Eigenen Kommentar löschen" on public.comments for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
grant select, insert on public.comments to authenticated;
grant update (deleted_at) on public.comments to authenticated;

-- «Hopp!» an jemanden, der heute spielt
create table if not exists public.cheers (
  match_id text references public.matches on delete cascade,
  from_id uuid references public.profiles on delete cascade default auth.uid(),
  to_id uuid references public.profiles on delete cascade,
  primary key (match_id, from_id, to_id)
);
alter table public.cheers enable row level security;
drop policy if exists "Hopp der Crew" on public.cheers;
create policy "Hopp der Crew" on public.cheers for select to authenticated
  using (to_id = (select auth.uid()) or private.in_crew(from_id));
drop policy if exists "Selbst anfeuern" on public.cheers;
create policy "Selbst anfeuern" on public.cheers for insert to authenticated with check (from_id = (select auth.uid()));
drop policy if exists "Anfeuern zurücknehmen" on public.cheers;
create policy "Anfeuern zurücknehmen" on public.cheers for delete to authenticated using (from_id = (select auth.uid()));
grant select, insert, delete on public.cheers to authenticated;

-- Phase 2: Spieler des Spiels
create table if not exists public.potm_votes (
  match_id text references public.matches on delete cascade,
  voter_id uuid references public.profiles on delete cascade default auth.uid(),
  nominee_id uuid not null references public.profiles on delete cascade,
  primary key (match_id, voter_id),
  check (voter_id <> nominee_id)
);
alter table public.potm_votes enable row level security;
drop policy if exists "Stimmen der Crew" on public.potm_votes;
create policy "Stimmen der Crew" on public.potm_votes for select to authenticated using (private.in_crew(voter_id));
drop policy if exists "Selbst abstimmen" on public.potm_votes;
create policy "Selbst abstimmen" on public.potm_votes for insert to authenticated with check (voter_id = (select auth.uid()));
grant select, insert on public.potm_votes to authenticated;

-- Phase 3: Live-Stand
create table if not exists public.match_live (
  match_id text primary key references public.matches on delete cascade,
  home int not null default 0 check (home >= 0),
  away int not null default 0 check (away >= 0),
  period text,
  updated_by uuid references public.profiles on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);
create or replace function private.at_match(match text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.match_players where match_id = match and user_id = auth.uid() and status = 'plays')
    or exists (select 1 from public.check_ins where match_id = match and user_id = auth.uid())
$$;
revoke all on function private.at_match(text) from public, anon;
grant execute on function private.at_match(text) to authenticated;
alter table public.match_live enable row level security;
drop policy if exists "Alle sehen den Live-Stand" on public.match_live;
create policy "Alle sehen den Live-Stand" on public.match_live for select to authenticated using (true);
drop policy if exists "Vor Ort nachführen" on public.match_live;
create policy "Vor Ort nachführen" on public.match_live for insert to authenticated with check (private.at_match(match_id) and updated_by = (select auth.uid()));
drop policy if exists "Vor Ort ändern" on public.match_live;
create policy "Vor Ort ändern" on public.match_live for update to authenticated
  using (private.at_match(match_id)) with check (updated_by = (select auth.uid()));
grant select, insert, update on public.match_live to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.match_live;
exception when duplicate_object then null;
end $$;

-- Phase 3: Ersatz gesucht
create table if not exists public.open_spots (
  id uuid primary key default gen_random_uuid(),
  match_id text not null references public.matches on delete cascade,
  team_id text references public.teams on delete cascade,
  created_by uuid references public.profiles on delete cascade default auth.uid(),
  role text,
  note text,
  filled_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
alter table public.open_spots enable row level security;
drop policy if exists "Crew sieht offene Plätze" on public.open_spots;
create policy "Crew sieht offene Plätze" on public.open_spots for select to authenticated using (private.in_crew(created_by));
drop policy if exists "Platz ausschreiben" on public.open_spots;
create policy "Platz ausschreiben" on public.open_spots for insert to authenticated
  with check (created_by = (select auth.uid()) and private.plays_for(team_id));
drop policy if exists "Platz übernehmen" on public.open_spots;
create policy "Platz übernehmen" on public.open_spots for update to authenticated
  using (private.in_crew(created_by)) with check (filled_by = (select auth.uid()) or created_by = (select auth.uid()));
grant select, insert, update on public.open_spots to authenticated;

-- Melden: Admins prüfen offene Meldungen
create table if not exists public.content_flags (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles on delete set null default auth.uid(),
  target_type text not null check (target_type in ('report', 'check_in', 'comment', 'profile')),
  target_id text not null,
  reason text check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;
alter table public.content_flags enable row level security;
drop policy if exists "Selbst melden" on public.content_flags;
create policy "Selbst melden" on public.content_flags for insert to authenticated with check (reporter_id = (select auth.uid()));
drop policy if exists "Eigene Meldungen und Admins" on public.content_flags;
create policy "Eigene Meldungen und Admins" on public.content_flags for select to authenticated
  using (reporter_id = (select auth.uid()) or private.is_admin());
drop policy if exists "Admins erledigen Meldungen" on public.content_flags;
create policy "Admins erledigen Meldungen" on public.content_flags for update to authenticated
  using (private.is_admin()) with check (private.is_admin());
grant select, insert on public.content_flags to authenticated;
grant update (resolved_at) on public.content_flags to authenticated;
create or replace view public.open_content_flags with (security_invoker = true) as
  select * from public.content_flags where resolved_at is null order by created_at;
grant select on public.open_content_flags to authenticated;

-- Profilbilder: öffentlich lesbar, jede Person schreibt in den eigenen Ordner
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/jpeg']), ('team-crests', 'team-crests', true, 524288, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;
drop policy if exists "Eigenes Profilbild" on storage.objects;
create policy "Eigenes Profilbild" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Eigenes Profilbild ersetzen" on storage.objects;
create policy "Eigenes Profilbild ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Eigenes Profilbild löschen" on storage.objects;
create policy "Eigenes Profilbild löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- RPC: Spiele, an denen wir beide waren, zugesagt oder gespielt haben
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
  where private.in_crew(other) and not private.is_blocked(other)
$$;
revoke all on function public.gemeinsam(uuid) from public, anon;
grant execute on function public.gemeinsam(uuid) to authenticated;

-- RPC: Feed der Crew, gruppiert nach Spiel, seitenweise nach Zeit
create or replace function public.feed(before timestamptz default null, lim int default 20)
returns table (match_id text, at timestamptz, reports jsonb, check_ins jsonb)
language sql stable security invoker set search_path = '' as $$
  with items as (
    select r.match_id, r.at, jsonb_build_object('user_id', r.user_id, 'at', r.at, 'stats', r.stats, 'note', r.note,
             'result_home', r.result_home, 'result_away', r.result_away, 'photo_path', r.photo_path) as item, 'r' as kind
    from public.reports r where r.deleted_at is null and not private.is_blocked(r.user_id)
    union all
    select c.match_id, c.at, jsonb_build_object('user_id', c.user_id, 'at', c.at, 'note', c.note, 'photo_path', c.photo_path), 'c'
    from public.check_ins c where not private.is_blocked(c.user_id)
  )
  select match_id, max(at) as at,
    coalesce(jsonb_agg(item order by at desc) filter (where kind = 'r'), '[]'),
    coalesce(jsonb_agg(item order by at desc) filter (where kind = 'c'), '[]')
  from items group by match_id
  having before is null or max(at) < before
  order by max(at) desc
  limit least(greatest(lim, 1), 100)
$$;
grant execute on function public.feed(timestamptz, int) to authenticated;

-- RPC: öffentliche Vorschau eines Einladungs-Links, nur unkritische Felder
create or replace function public.invite_preview(code text)
returns table (user_id uuid, name text, initials text, avatar_url text, friends int,
               next_match text, next_start timestamptz, next_home text, next_away text, next_venue text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.initials, p.avatar_url,
    (select count(*)::int from public.friendships f where f.user_id = p.id),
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
  where p.invite_code = lower(code)
$$;
grant execute on function public.invite_preview(text) to anon, authenticated;

-- RPC: Titel und Beschreibung für Link-Vorschauen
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
      select t.name || coalesce(' ' || t.label, '') || ' auf Sportwithme',
             l.name || '. Spiele, Resultate und wer dabei ist.'
      from public.teams t join public.leagues l on l.id = t.league_id
      where t.id = key or (kind = 't' and exists (select 1 from public.team_invites i where i.code = key and i.team_id = t.id))
      limit 1;
  end if;
end $$;
grant execute on function public.og_info(text) to anon, authenticated;

-- RPC: Einladungs-Code annehmen
create or replace function public.accept_invite(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inviter uuid;
begin
  select id into inviter from public.profiles where invite_code = lower(code);
  if inviter is null then raise exception 'Einladung ungültig'; end if;
  if inviter <> auth.uid() then perform public.add_friend(inviter); end if;
  return inviter;
end $$;
revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- RPC: eigenes Konto löschen; alle Daten hängen am Konto und verschwinden mit
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- RPC: Kalender-Schlüssel erneuern
create or replace function public.rotate_calendar_token() returns uuid
language sql security definer set search_path = '' as $$
  update public.profiles set calendar_token = gen_random_uuid() where id = auth.uid() returning calendar_token
$$;
revoke all on function public.rotate_calendar_token() from public, anon;
grant execute on function public.rotate_calendar_token() to authenticated;

-- Crew statt nur Freunde: Teamkollegen sehen einander auch ohne Freundschaft.
-- Blockierte Personen bleiben in beide Richtungen unsichtbar.
drop policy if exists "Zusagen von mir und Freunden" on public.attendances;
drop policy if exists "Zusagen der Crew" on public.attendances;
create policy "Zusagen der Crew" on public.attendances for select to authenticated
  using (private.in_crew(user_id) and not private.is_blocked(user_id));
drop policy if exists "Check-ins von mir und Freunden" on public.check_ins;
drop policy if exists "Check-ins der Crew" on public.check_ins;
create policy "Check-ins der Crew" on public.check_ins for select to authenticated
  using (private.in_crew(user_id) and not private.is_blocked(user_id));
drop policy if exists "Berichte von mir und Freunden" on public.reports;
drop policy if exists "Berichte der Crew" on public.reports;
create policy "Berichte der Crew" on public.reports for select to authenticated
  using (private.in_crew(user_id) and not private.is_blocked(user_id));
drop policy if exists "Applaus von mir und Freunden" on public.applause;
drop policy if exists "Applaus der Crew" on public.applause;
create policy "Applaus der Crew" on public.applause for select to authenticated
  using (private.in_crew(user_id) and not private.is_blocked(user_id));
drop policy if exists "Fotos von mir und Freunden" on storage.objects;
drop policy if exists "Fotos der Crew" on storage.objects;
create policy "Fotos der Crew" on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and private.in_crew(((storage.foldername(name))[1])::uuid));

-- Alte Freundes-Links /freund/<id> zeigen dieselbe Vorschau wie /i/<code>
create or replace function public.invite_preview(code text)
returns table (user_id uuid, name text, initials text, avatar_url text, friends int,
               next_match text, next_start timestamptz, next_home text, next_away text, next_venue text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.initials, p.avatar_url,
    (select count(*)::int from public.friendships f where f.user_id = p.id),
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
grant execute on function public.invite_preview(text) to anon, authenticated;

create or replace function public.accept_invite(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inviter uuid;
begin
  select id into inviter from public.profiles where invite_code = lower(code) or id::text = lower(code);
  if inviter is null then raise exception 'Einladung ungültig'; end if;
  if inviter <> auth.uid() then perform public.add_friend(inviter); end if;
  return inviter;
end $$;
revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;
