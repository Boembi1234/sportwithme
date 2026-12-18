-- Sportwithme: Tabellen, Zugriffsregeln und Funktionen.
-- Wird von scripts/generate-setup.mjs mit den Startdaten zu setup.sql verbunden.

-- Profile: eines pro Konto, entsteht bei der Registrierung
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  initials text not null check (char_length(initials) between 1 and 3),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1));
  second text := nullif(split_part(n, ' ', 2), '');
begin
  insert into public.profiles (id, name, initials)
  values (new.id, left(n, 60), upper(left(n, 1) || coalesce(left(second, 1), substr(n, 2, 1))));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Stammdaten: für alle lesbar, damit geteilte Spiel-Links ohne Konto funktionieren.
-- Angemeldete dürfen ergänzen, aber nichts ändern oder löschen.
create table public.venues (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  city text not null,
  canton text not null,
  kind text not null check (kind in ('halle', 'stadion')),
  lat double precision not null,
  lng double precision not null,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

create table public.leagues (
  id text primary key default gen_random_uuid()::text,
  sport text not null check (sport in ('unihockey', 'fussball', 'handball', 'volleyball')),
  name text not null,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  unique (sport, name)
);

create table public.teams (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  label text,
  league_id text not null references public.leagues,
  venue_id text references public.venues,
  -- Kalender-Abo des Verbands, aus dem der Spielplan kommt
  calendar_url text,
  -- nur als Gegner aus einem Spielplan angelegt; erscheint nicht in der Vereinsliste
  opponent boolean not null default false,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

create table public.matches (
  id text primary key default gen_random_uuid()::text,
  league_id text not null references public.leagues,
  home_team_id text not null references public.teams,
  away_team_id text not null references public.teams,
  venue_id text not null references public.venues,
  start_at timestamptz not null,
  result_home int,
  result_away int,
  result_note text,
  -- Kennung beim Verband (z. B. Spielnummer aus dem Kalender-Abo)
  external_id text unique,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  check (home_team_id <> away_team_id)
);
create index matches_start_at on public.matches (start_at);

-- Freundschaften gelten in beide Richtungen und entstehen nur über add_friend
create table public.friendships (
  user_id uuid not null references public.profiles on delete cascade,
  friend_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships where user_id = auth.uid() and friend_id = other)
$$;

create function public.add_friend(other uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or other = auth.uid() then
    raise exception 'Freundschaft nicht möglich';
  end if;
  insert into public.friendships (user_id, friend_id)
  values (auth.uid(), other), (other, auth.uid())
  on conflict do nothing;
end $$;

revoke execute on function public.add_friend(uuid) from public, anon;
grant execute on function public.add_friend(uuid) to authenticated;

-- Wer in welchem Team spielt
create table public.team_members (
  team_id text not null references public.teams on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  primary key (team_id, user_id)
);

-- Eigene Einträge; sichtbar für mich und meine Freunde
create table public.attendances (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  match_id text not null references public.matches on delete cascade,
  primary key (user_id, match_id)
);

create table public.check_ins (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  match_id text not null references public.matches on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, match_id)
);

create table public.reports (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  match_id text not null references public.matches on delete cascade,
  at timestamptz not null default now(),
  stats jsonb not null default '{}',
  note text check (char_length(note) <= 140),
  -- Pfad des Fotos im Speicher «report-photos»: <user_id>/<match_id>.jpg
  photo_path text,
  result_home int,
  result_away int,
  result_note text,
  primary key (user_id, match_id)
);

create table public.applause (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  match_id text not null references public.matches on delete cascade,
  primary key (user_id, match_id)
);

-- Einladungen an ein Spiel und in ein Team
create table public.invitations (
  from_user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  to_user_id uuid not null references public.profiles on delete cascade,
  match_id text not null references public.matches on delete cascade,
  status text not null default 'open' check (status in ('open', 'going', 'maybe', 'declined')),
  primary key (from_user_id, to_user_id, match_id)
);

create table public.team_invites (
  team_id text not null references public.teams on delete cascade,
  from_user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  to_user_id uuid not null references public.profiles on delete cascade,
  status text not null default 'open' check (status in ('open', 'joined', 'declined')),
  primary key (team_id, to_user_id)
);

-- Zugriffsregeln
alter table public.profiles enable row level security;
alter table public.venues enable row level security;
alter table public.leagues enable row level security;
alter table public.teams enable row level security;
alter table public.matches enable row level security;
alter table public.friendships enable row level security;
alter table public.team_members enable row level security;
alter table public.attendances enable row level security;
alter table public.check_ins enable row level security;
alter table public.reports enable row level security;
alter table public.applause enable row level security;
alter table public.invitations enable row level security;
alter table public.team_invites enable row level security;

create policy "Angemeldete sehen Profile" on public.profiles for select to authenticated using (true);
create policy "Eigenes Profil ändern" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Alle sehen Hallen" on public.venues for select to anon, authenticated using (true);
create policy "Angemeldete erfassen Hallen" on public.venues for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Alle sehen Ligen" on public.leagues for select to anon, authenticated using (true);
create policy "Angemeldete erfassen Ligen" on public.leagues for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Alle sehen Teams" on public.teams for select to anon, authenticated using (true);
create policy "Angemeldete erfassen Teams" on public.teams for insert to authenticated with check (created_by = (select auth.uid()));
-- Teammitglieder hinterlegen das Kalender-Abo und führen verschobene Spiele nach
create function public.plays_for(team text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members where team_id = team and user_id = auth.uid())
$$;
create policy "Mitglieder hinterlegen den Kalender" on public.teams for update to authenticated
  using (public.plays_for(id)) with check (public.plays_for(id));
create policy "Mitglieder führen Spiele nach" on public.matches for update to authenticated
  using (public.plays_for(home_team_id) or public.plays_for(away_team_id))
  with check (public.plays_for(home_team_id) or public.plays_for(away_team_id));
create policy "Alle sehen Spiele" on public.matches for select to anon, authenticated using (true);
create policy "Angemeldete erfassen Spiele" on public.matches for insert to authenticated with check (created_by = (select auth.uid()));

create policy "Eigene Freundschaften sehen" on public.friendships for select to authenticated
  using (user_id = (select auth.uid()) or friend_id = (select auth.uid()));
create policy "Freundschaft beenden" on public.friendships for delete to authenticated
  using (user_id = (select auth.uid()) or friend_id = (select auth.uid()));

create policy "Angemeldete sehen Teams und Mitglieder" on public.team_members for select to authenticated using (true);
create policy "Selbst beitreten" on public.team_members for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Selbst austreten" on public.team_members for delete to authenticated using (user_id = (select auth.uid()));

create policy "Zusagen von mir und Freunden" on public.attendances for select to authenticated
  using (user_id = (select auth.uid()) or public.is_friend(user_id));
create policy "Eigene Zusage setzen" on public.attendances for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Eigene Zusage löschen" on public.attendances for delete to authenticated using (user_id = (select auth.uid()));

create policy "Check-ins von mir und Freunden" on public.check_ins for select to authenticated
  using (user_id = (select auth.uid()) or public.is_friend(user_id));
create policy "Selbst einchecken" on public.check_ins for insert to authenticated with check (user_id = (select auth.uid()));

create policy "Berichte von mir und Freunden" on public.reports for select to authenticated
  using (user_id = (select auth.uid()) or public.is_friend(user_id));
create policy "Eigenen Bericht schreiben" on public.reports for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Eigenen Bericht ändern" on public.reports for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Applaus von mir und Freunden" on public.applause for select to authenticated
  using (user_id = (select auth.uid()) or public.is_friend(user_id));
create policy "Selbst applaudieren" on public.applause for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Applaus zurücknehmen" on public.applause for delete to authenticated using (user_id = (select auth.uid()));

create policy "Eigene Einladungen sehen" on public.invitations for select to authenticated
  using (from_user_id = (select auth.uid()) or to_user_id = (select auth.uid()));
create policy "Freunde einladen" on public.invitations for insert to authenticated
  with check (from_user_id = (select auth.uid()) and public.is_friend(to_user_id));
create policy "Auf Einladung antworten" on public.invitations for update to authenticated
  using (to_user_id = (select auth.uid())) with check (to_user_id = (select auth.uid()));

create policy "Eigene Team-Einladungen sehen" on public.team_invites for select to authenticated
  using (from_user_id = (select auth.uid()) or to_user_id = (select auth.uid()));
create policy "Freunde ins Team einladen" on public.team_invites for insert to authenticated
  with check (from_user_id = (select auth.uid()) and public.is_friend(to_user_id));
create policy "Auf Team-Einladung antworten" on public.team_invites for update to authenticated
  using (to_user_id = (select auth.uid())) with check (to_user_id = (select auth.uid()));

-- Rechte für die Daten-Schnittstelle; was erlaubt ist, entscheiden die Regeln oben
grant select on public.venues, public.leagues, public.teams, public.matches to anon;
grant select, insert on public.venues, public.leagues, public.teams, public.matches to authenticated;
-- Nur diese Spalten lassen sich ändern, Resultate und Teams nicht
grant update (calendar_url) on public.teams to authenticated;
grant update (start_at, venue_id) on public.matches to authenticated;
grant select, update on public.profiles to authenticated;
grant select, delete on public.friendships to authenticated;
grant select, insert, delete on public.team_members, public.attendances, public.applause to authenticated;
grant select, insert on public.check_ins to authenticated;
grant select, insert, update on public.reports, public.invitations, public.team_invites to authenticated;

-- Absicherung: Hilfsfunktionen in ein Schema, das die Daten-Schnittstelle
-- nicht anbietet. Die Regeln oben verweisen weiter auf dieselben Funktionen.
create schema if not exists private;
alter function public.is_friend(uuid) set schema private;
alter function public.plays_for(text) set schema private;
alter function public.handle_new_user() set schema private;
revoke all on function private.is_friend(uuid), private.plays_for(text), private.handle_new_user() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_friend(uuid), private.plays_for(text) to authenticated;

-- Indizes für die häufigsten Abfragen
create index if not exists attendances_match on public.attendances (match_id);
create index if not exists check_ins_match on public.check_ins (match_id);
create index if not exists reports_match on public.reports (match_id);
create index if not exists applause_match on public.applause (match_id);
create index if not exists invitations_to on public.invitations (to_user_id);
create index if not exists invitations_match on public.invitations (match_id);
create index if not exists team_invites_to on public.team_invites (to_user_id);
create index if not exists team_invites_from on public.team_invites (from_user_id);
create index if not exists team_members_user on public.team_members (user_id);
create index if not exists friendships_friend on public.friendships (friend_id);
create index if not exists matches_home on public.matches (home_team_id);
create index if not exists matches_away on public.matches (away_team_id);
create index if not exists matches_venue on public.matches (venue_id);
create index if not exists teams_league on public.teams (league_id);

-- Fotos zu Spielberichten: privater Speicher, sichtbar für mich und meine Freunde
alter table public.reports add column if not exists photo_path text;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists "Fotos von mir und Freunden" on storage.objects;
create policy "Fotos von mir und Freunden" on storage.objects for select to authenticated
  using (bucket_id = 'report-photos' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_friend(((storage.foldername(name))[1])::uuid)));
drop policy if exists "Eigene Fotos hochladen" on storage.objects;
create policy "Eigene Fotos hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Eigene Fotos ersetzen" on storage.objects;
create policy "Eigene Fotos ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Eigene Fotos löschen" on storage.objects;
create policy "Eigene Fotos löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'report-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Abmachen: Wer zu einem Spiel einlädt, bildet eine Gruppe. Alle Eingeladenen
-- sehen die ganze Gruppe und den Treffpunkt, nicht nur ihre eigene Einladung.
create table if not exists public.meetups (
  from_user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  match_id text not null references public.matches on delete cascade,
  note text check (char_length(note) <= 80),
  created_at timestamptz not null default now(),
  primary key (from_user_id, match_id)
);
alter table public.meetups enable row level security;

-- Bin ich in der Abmachung von «organizer» zu diesem Spiel eingeladen?
create or replace function private.in_meetup(organizer uuid, match text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.invitations i
    where i.from_user_id = organizer and i.match_id = match and i.to_user_id = (select auth.uid())
  )
$$;
revoke all on function private.in_meetup(uuid, text) from public, anon;
grant execute on function private.in_meetup(uuid, text) to authenticated;

drop policy if exists "Eigene Einladungen sehen" on public.invitations;
create policy "Einladungen meiner Abmachungen sehen" on public.invitations for select to authenticated
  using (from_user_id = (select auth.uid()) or to_user_id = (select auth.uid()) or private.in_meetup(from_user_id, match_id));

create policy "Abmachungen sehen" on public.meetups for select to authenticated
  using (from_user_id = (select auth.uid()) or private.in_meetup(from_user_id, match_id));
create policy "Eigene Abmachung anlegen" on public.meetups for insert to authenticated
  with check (from_user_id = (select auth.uid()));
create policy "Eigene Abmachung ändern" on public.meetups for update to authenticated
  using (from_user_id = (select auth.uid())) with check (from_user_id = (select auth.uid()));
grant select, insert, update on public.meetups to authenticated;
create index if not exists meetups_match on public.meetups (match_id);

-- Fan-Posts: Foto und Notiz zum Check-in, sichtbar wie der Check-in selbst
alter table public.check_ins add column if not exists note text check (char_length(note) <= 140);
alter table public.check_ins add column if not exists photo_path text;
drop policy if exists "Eigenen Check-in ergänzen" on public.check_ins;
create policy "Eigenen Check-in ergänzen" on public.check_ins for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (note, photo_path) on public.check_ins to authenticated;

-- Länder: Hallen im Ausland tragen ihr ISO-Kürzel, Schweizer Hallen bleiben leer
alter table public.venues add column if not exists country text check (country is null or country ~ '^[A-Z]{2}$');

-- Öffentliche Spielseite: nur Anzahlen, keine Namen. Für geteilte Links ohne Konto.
create or replace function public.match_crowd(match text)
returns table (going int, checked_in int)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*)::int from public.attendances a where a.match_id = match),
    (select count(*)::int from public.check_ins c where c.match_id = match)
$$;
grant execute on function public.match_crowd(text) to anon, authenticated;
