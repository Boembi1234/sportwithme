-- Sportwithme: einmal im Supabase SQL Editor ausführen.
-- Erzeugt von scripts/generate-setup.mjs, nicht von Hand ändern.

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
  status text not null default 'open' check (status in ('open', 'going', 'declined')),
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

-- Startdaten
insert into public.venues (id, name, city, canton, kind, lat, lng, created_by) values
  ('letzigrund', 'Stadion Letzigrund', 'Zürich', 'ZH', 'stadion', 47.3828, 8.504, null),
  ('saalsporthalle', 'Saalsporthalle', 'Zürich', 'ZH', 'halle', 47.3577, 8.5218, null),
  ('hardau', 'Sporthalle Hardau', 'Zürich', 'ZH', 'halle', 47.3797, 8.508, null),
  ('utogrund', 'Sportanlage Utogrund', 'Zürich', 'ZH', 'stadion', 47.3768, 8.4998, null),
  ('heerenschuerli', 'Sportanlage Heerenschürli', 'Zürich', 'ZH', 'stadion', 47.4078, 8.5818, null),
  ('imbirch', 'Sporthalle Im Birch', 'Zürich', 'ZH', 'halle', 47.4146, 8.5362, null),
  ('brunau', 'Sportanlage Allmend Brunau', 'Zürich', 'ZH', 'stadion', 47.354, 8.523, null),
  ('hoenggerberg', 'Sportplatz Hönggerberg', 'Zürich', 'ZH', 'stadion', 47.407, 8.501, null),
  ('ruebisbach', 'Sporthalle Ruebisbach', 'Kloten', 'ZH', 'halle', 47.448, 8.579, null),
  ('hueenerweid', 'Sporthalle Hüenerweid', 'Dietlikon', 'ZH', 'halle', 47.425, 8.619, null),
  ('hirslen', 'Sporthalle Hirslen', 'Bülach', 'ZH', 'halle', 47.515, 8.537, null),
  ('urdorf', 'Zentrumshalle', 'Urdorf', 'ZH', 'halle', 47.385, 8.425, null),
  ('dornau', 'Sportanlage Dornau', 'Dietikon', 'ZH', 'stadion', 47.41, 8.408, null),
  ('buchholz', 'Sporthalle Buchholz', 'Uster', 'ZH', 'halle', 47.3555, 8.7275, null),
  ('kirchwies', 'Sporthalle Kirchwies', 'Egg', 'ZH', 'halle', 47.301, 8.69, null),
  ('farlifang', 'Sporthalle Farlifang', 'Zumikon', 'ZH', 'halle', 47.332, 8.624, null),
  ('frohberg', 'Sporthalle Frohberg', 'Stäfa', 'ZH', 'halle', 47.244, 8.73, null),
  ('moos', 'Sportanlage Moos', 'Wettswil', 'ZH', 'stadion', 47.342, 8.475, null),
  ('schwarz', 'Sporthalle Schwarz', 'Rüti', 'ZH', 'halle', 47.259, 8.851, null),
  ('schuetzenwiese', 'Stadion Schützenwiese', 'Winterthur', 'ZH', 'stadion', 47.5013, 8.7178, null),
  ('axa', 'AXA Arena', 'Winterthur', 'ZH', 'halle', 47.4958, 8.7462, null),
  ('eulachhalle', 'Eulachhalle', 'Winterthur', 'ZH', 'halle', 47.5027, 8.7125, null),
  ('oberseen', 'Sporthalle Oberseen', 'Winterthur', 'ZH', 'halle', 47.483, 8.764, null),
  ('bbc', 'BBC Arena', 'Schaffhausen', 'SH', 'halle', 47.7185, 8.6565, null),
  ('esp', 'Stadion Esp', 'Baden', 'AG', 'stadion', 47.444, 8.29, null),
  ('goeasy', 'GoEasy Arena', 'Siggenthal Station', 'AG', 'halle', 47.518, 8.239, null),
  ('gruenfeld', 'Stadion Grünfeld', 'Rapperswil-Jona', 'SG', 'stadion', 47.229, 8.837, null),
  ('guettingersreuti', 'Sporthalle Güttingersreuti', 'Weinfelden', 'TG', 'halle', 47.57, 9.095, null),
  ('loehracker', 'Sporthalle Löhracker', 'Aadorf', 'TG', 'halle', 47.493, 8.9, null),
  ('chrummen', 'Sportanlage Chrummen', 'Freienbach', 'SZ', 'stadion', 47.201, 8.757, null),
  ('altendorf', 'Mehrzweckhalle Altendorf', 'Altendorf', 'SZ', 'halle', 47.19, 8.832, null);

insert into public.leagues (id, sport, name, created_by) values
  ('uh-lupl-m', 'unihockey', 'L-UPL Männer', null),
  ('uh-lupl-f', 'unihockey', 'L-UPL Frauen', null),
  ('uh-nlb-m', 'unihockey', 'NLB Männer', null),
  ('fb-sl', 'fussball', 'Super League', null),
  ('fb-chl', 'fussball', 'Challenge League', null),
  ('fb-pl', 'fussball', 'Promotion League', null),
  ('fb-1l', 'fussball', '1. Liga', null),
  ('hb-qhl', 'handball', 'QHL Männer', null),
  ('hb-spl1', 'handball', 'SPL1 Frauen', null),
  ('hb-nlb-m', 'handball', 'NLB Männer', null),
  ('vb-nla-f', 'volleyball', 'NLA Frauen', null),
  ('vb-nlb-f', 'volleyball', 'NLB Frauen', null);

insert into public.teams (id, name, league_id, venue_id, created_by) values
  ('fcz', 'FC Zürich', 'fb-sl', 'letzigrund', null),
  ('gcz', 'Grasshopper Club Zürich', 'fb-sl', 'letzigrund', null),
  ('fcw', 'FC Winterthur', 'fb-sl', 'schuetzenwiese', null),
  ('fcb', 'FC Basel 1893', 'fb-sl', null, null),
  ('yb', 'BSC Young Boys', 'fb-sl', null, null),
  ('fcsg', 'FC St. Gallen 1879', 'fb-sl', null, null),
  ('fcl', 'FC Luzern', 'fb-sl', null, null),
  ('servette', 'Servette FC', 'fb-sl', null, null),
  ('lugano', 'FC Lugano', 'fb-sl', null, null),
  ('lausanne', 'FC Lausanne-Sport', 'fb-sl', null, null),
  ('sion', 'FC Sion', 'fb-sl', null, null),
  ('thun', 'FC Thun', 'fb-sl', null, null),
  ('fcrj', 'FC Rapperswil-Jona', 'fb-chl', 'gruenfeld', null),
  ('aarau', 'FC Aarau', 'fb-chl', null, null),
  ('wil', 'FC Wil 1900', 'fb-chl', null, null),
  ('vaduz', 'FC Vaduz', 'fb-chl', null, null),
  ('xamax', 'Neuchâtel Xamax FCS', 'fb-chl', null, null),
  ('yverdon', 'Yverdon Sport FC', 'fb-chl', null, null),
  ('fczu21', 'FC Zürich U21', 'fb-pl', 'heerenschuerli', null),
  ('fcbaden', 'FC Baden', 'fb-pl', 'esp', null),
  ('bruehl', 'SC Brühl', 'fb-pl', null, null),
  ('cham', 'SC Cham', 'fb-pl', null, null),
  ('kriens', 'SC Kriens', 'fb-pl', null, null),
  ('breitenrain', 'FC Breitenrain', 'fb-pl', null, null),
  ('biel', 'FC Biel-Bienne', 'fb-pl', null, null),
  ('yf', 'SC YF Juventus', 'fb-1l', 'utogrund', null),
  ('redstar', 'FC Red Star Zürich', 'fb-1l', 'brunau', null),
  ('hoengg', 'SV Höngg', 'fb-1l', 'hoenggerberg', null),
  ('dietikon', 'FC Dietikon', 'fb-1l', 'dornau', null),
  ('wb', 'FC Wettswil-Bonstetten', 'fb-1l', 'moos', null),
  ('freienbach', 'FC Freienbach', 'fb-1l', 'chrummen', null),
  ('tuggen', 'FC Tuggen', 'fb-1l', null, null),
  ('kosova', 'FC Kosova', 'fb-1l', null, null),
  ('linth', 'FC Linth 04', 'fb-1l', null, null),
  ('uzwil', 'FC Uzwil', 'fb-1l', null, null),
  ('thalwil', 'FC Thalwil', 'fb-1l', null, null),
  ('gc-uh', 'Grasshopper Club Zürich', 'uh-lupl-m', 'hardau', null),
  ('hcr', 'HC Rychenberg Winterthur', 'uh-lupl-m', 'axa', null),
  ('uster', 'UHC Uster', 'uh-lupl-m', 'buchholz', null),
  ('jets-m', 'Kloten-Dietlikon Jets', 'uh-lupl-m', 'ruebisbach', null),
  ('thurgau', 'Floorball Thurgau', 'uh-lupl-m', 'guettingersreuti', null),
  ('zug-m', 'Zug United', 'uh-lupl-m', null, null),
  ('koeniz', 'Floorball Köniz Bern', 'uh-lupl-m', null, null),
  ('wiler', 'SV Wiler-Ersigen', 'uh-lupl-m', null, null),
  ('malans', 'UHC Alligator Malans', 'uh-lupl-m', null, null),
  ('chur', 'Chur Unihockey', 'uh-lupl-m', null, null),
  ('tigers', 'Tigers Langnau', 'uh-lupl-m', null, null),
  ('wasa-m', 'UHC Waldkirch-St. Gallen', 'uh-lupl-m', null, null),
  ('jets-f', 'Kloten-Dietlikon Jets', 'uh-lupl-f', 'hueenerweid', null),
  ('redants', 'Red Ants Winterthur', 'uh-lupl-f', 'oberseen', null),
  ('riders', 'Floorball Riders DBR', 'uh-lupl-f', 'schwarz', null),
  ('zug-f', 'Zug United', 'uh-lupl-f', null, null),
  ('piranha', 'piranha chur', 'uh-lupl-f', null, null),
  ('skorpion', 'Skorpion Emmental Zollbrück', 'uh-lupl-f', null, null),
  ('wizards', 'Wizards Bern Burgdorf', 'uh-lupl-f', null, null),
  ('laupen', 'UHC Laupen ZH', 'uh-lupl-f', null, null),
  ('beo', 'Unihockey Berner Oberland', 'uh-lupl-f', null, null),
  ('buelach', 'Bülach Floorball', 'uh-nlb-m', 'hirslen', null),
  ('limmattal', 'Unihockey Limmattal', 'uh-nlb-m', 'urdorf', null),
  ('pfanni', 'UHC Pfannenstiel Egg', 'uh-nlb-m', 'kirchwies', null),
  ('zuerisee', 'Zürisee Unihockey ZKB', 'uh-nlb-m', 'farlifang', null),
  ('reddevils', 'Red Devils March-Höfe', 'uh-nlb-m', 'altendorf', null),
  ('fribourg', 'Floorball Fribourg', 'uh-nlb-m', null, null),
  ('ticino', 'Ticino Unihockey', 'uh-nlb-m', null, null),
  ('sarganserland', 'UHC Sarganserland', 'uh-nlb-m', null, null),
  ('uhcthun', 'UHC Thun', 'uh-nlb-m', null, null),
  ('adastra', 'Ad Astra Obwalden', 'uh-nlb-m', null, null),
  ('pfadi', 'Pfadi Winterthur', 'hb-qhl', 'axa', null),
  ('gca-m', 'GC Amicitia Zürich', 'hb-qhl', 'saalsporthalle', null),
  ('kadetten', 'Kadetten Schaffhausen', 'hb-qhl', 'bbc', null),
  ('hckl', 'HC Kriens-Luzern', 'hb-qhl', null, null),
  ('bsv', 'BSV Bern', 'hb-qhl', null, null),
  ('wacker', 'Wacker Thun', 'hb-qhl', null, null),
  ('suhr', 'HSC Suhr Aarau', 'hb-qhl', null, null),
  ('otmar', 'TSV St. Otmar St. Gallen', 'hb-qhl', null, null),
  ('rtv', 'RTV 1879 Basel', 'hb-qhl', null, null),
  ('gca-f', 'GC Amicitia Zürich', 'hb-spl1', 'saalsporthalle', null),
  ('yellow', 'Yellow Winterthur', 'hb-spl1', 'eulachhalle', null),
  ('lcbruehl', 'LC Brühl Handball', 'hb-spl1', null, null),
  ('spono', 'Spono Eagles', 'hb-spl1', null, null),
  ('lkzug', 'LK Zug', 'hb-spl1', null, null),
  ('rotweiss', 'DHB Rotweiss Thun', 'hb-spl1', null, null),
  ('kreuzlingen', 'HSC Kreuzlingen', 'hb-spl1', null, null),
  ('lakers', 'Lakers Stäfa', 'hb-nlb-m', 'frohberg', null),
  ('endingen', 'Handball Endingen', 'hb-nlb-m', 'goeasy', null),
  ('waedihorgen', 'SG Wädenswil/Horgen', 'hb-nlb-m', null, null),
  ('hsbiel', 'HS Biel', 'hb-nlb-m', null, null),
  ('stvbaden', 'STV Baden', 'hb-nlb-m', null, null),
  ('moehlin', 'TV Möhlin', 'hb-nlb-m', null, null),
  ('gossau', 'Fortitudo Gossau', 'hb-nlb-m', null, null),
  ('kanti', 'VC Kanti Schaffhausen', 'vb-nla-f', 'bbc', null),
  ('aesch', 'Sm''Aesch Pfeffingen', 'vb-nla-f', null, null),
  ('nuc', 'NUC Volleyball', 'vb-nla-f', null, null),
  ('duedingen', 'Volley Düdingen', 'vb-nla-f', null, null),
  ('toggenburg', 'Volley Toggenburg', 'vb-nla-f', null, null),
  ('geneve', 'Genève Volley', 'vb-nla-f', null, null),
  ('vblugano', 'Volley Lugano', 'vb-nla-f', null, null),
  ('volero', 'Volero Zürich', 'vb-nlb-f', 'imbirch', null),
  ('zuriunterland', 'VBC Züri Unterland', 'vb-nlb-f', 'ruebisbach', null),
  ('aadorf', 'VBC Aadorf', 'vb-nlb-f', 'loehracker', null),
  ('vbluzern', 'Volley Luzern', 'vb-nlb-f', null, null),
  ('glaronia', 'VBC Glaronia', 'vb-nlb-f', null, null),
  ('steinhausen', 'VBC Steinhausen', 'vb-nlb-f', null, null),
  ('vbmoehlin', 'Volley Möhlin', 'vb-nlb-f', null, null);

-- Spiele relativ zur laufenden Woche (Montag), Anspielzeit in Schweizer Zeit
insert into public.matches (id, league_id, home_team_id, away_team_id, venue_id, start_at, result_home, result_away, result_note, created_by)
select id, league_id, home, away, venue,
  (date_trunc('week', now() at time zone 'Europe/Zurich') + make_interval(days => week * 7 + weekday) + kickoff::time) at time zone 'Europe/Zurich',
  rh, ra, rn, null
from (values
  ('p8-05', 'hb-qhl', 'kadetten', 'otmar', 'bbc', -8, 2, '19:30', 30, 25, null),
  ('p8-28', 'fb-pl', 'fcbaden', 'bruehl', 'esp', -8, 2, '20:00', 0, 1, null),
  ('p8-29', 'hb-spl1', 'yellow', 'lcbruehl', 'eulachhalle', -8, 2, '20:00', 28, 33, null),
  ('p8-19', 'hb-qhl', 'pfadi', 'wacker', 'axa', -8, 3, '19:30', 28, 27, null),
  ('p8-26', 'vb-nlb-f', 'aadorf', 'steinhausen', 'loehracker', -8, 3, '20:15', 3, 2, null),
  ('p8-22', 'uh-nlb-m', 'buelach', 'ticino', 'hirslen', -8, 4, '20:00', 2, 3, null),
  ('p8-01', 'fb-chl', 'fcrj', 'vaduz', 'gruenfeld', -8, 4, '20:15', 1, 3, null),
  ('p8-07', 'hb-spl1', 'gca-f', 'rotweiss', 'saalsporthalle', -8, 5, '16:00', 28, 28, null),
  ('p8-10', 'fb-1l', 'redstar', 'wb', 'brunau', -8, 5, '16:00', 3, 1, null),
  ('p8-18', 'fb-1l', 'yf', 'thalwil', 'utogrund', -8, 5, '16:00', 1, 2, null),
  ('p8-04', 'fb-1l', 'freienbach', 'linth', 'chrummen', -8, 5, '17:00', 1, 3, null),
  ('p8-25', 'uh-lupl-m', 'jets-m', 'wiler', 'ruebisbach', -8, 5, '17:00', 4, 6, null),
  ('p8-21', 'hb-nlb-m', 'endingen', 'waedihorgen', 'goeasy', -8, 5, '17:30', 33, 36, null),
  ('p8-12', 'fb-sl', 'gcz', 'lugano', 'letzigrund', -8, 5, '18:00', 2, 1, null),
  ('p8-23', 'uh-nlb-m', 'pfanni', 'zuerisee', 'kirchwies', -8, 5, '18:00', 7, 3, null),
  ('p8-09', 'uh-nlb-m', 'limmattal', 'sarganserland', 'urdorf', -8, 5, '19:00', 5, 8, null),
  ('p8-11', 'uh-lupl-m', 'hcr', 'wasa-m', 'axa', -8, 5, '19:30', 5, 2, null),
  ('p8-24', 'hb-nlb-m', 'lakers', 'gossau', 'frohberg', -8, 5, '19:30', 35, 28, null),
  ('p8-06', 'fb-sl', 'fcw', 'thun', 'schuetzenwiese', -8, 6, '14:00', 3, 0, null),
  ('p8-15', 'uh-lupl-f', 'jets-f', 'redants', 'hueenerweid', -8, 6, '14:00', 6, 4, null),
  ('p8-20', 'fb-sl', 'fcz', 'lausanne', 'letzigrund', -8, 6, '14:00', 3, 3, null),
  ('p8-03', 'fb-pl', 'fczu21', 'breitenrain', 'heerenschuerli', -8, 6, '14:30', 3, 3, null),
  ('p8-08', 'fb-1l', 'dietikon', 'hoengg', 'dornau', -8, 6, '14:30', 2, 3, null),
  ('p8-16', 'vb-nla-f', 'kanti', 'toggenburg', 'bbc', -8, 6, '15:00', 3, 0, null),
  ('p8-02', 'uh-nlb-m', 'reddevils', 'fribourg', 'altendorf', -8, 6, '16:00', 5, 3, null),
  ('p8-17', 'vb-nlb-f', 'zuriunterland', 'volero', 'ruebisbach', -8, 6, '16:00', 3, 1, null),
  ('p8-27', 'hb-qhl', 'gca-m', 'bsv', 'saalsporthalle', -8, 6, '16:00', 30, 28, null),
  ('p8-30', 'uh-lupl-m', 'gc-uh', 'thurgau', 'hardau', -8, 6, '16:00', 3, 4, null),
  ('p8-13', 'uh-lupl-f', 'riders', 'zug-f', 'schwarz', -8, 6, '17:00', 3, 5, null),
  ('p8-14', 'uh-lupl-m', 'uster', 'zug-m', 'buchholz', -8, 6, '17:00', 9, 10, 'n.V.'),
  ('p7-21', 'hb-nlb-m', 'endingen', 'stvbaden', 'goeasy', -7, 1, '20:15', 36, 31, null),
  ('p7-22', 'hb-qhl', 'kadetten', 'gca-m', 'bbc', -7, 2, '19:30', 30, 25, null),
  ('p7-17', 'fb-1l', 'dietikon', 'kosova', 'dornau', -7, 2, '20:00', 0, 1, null),
  ('p7-20', 'fb-pl', 'fczu21', 'cham', 'heerenschuerli', -7, 2, '20:00', 2, 2, null),
  ('p7-24', 'fb-pl', 'fcbaden', 'bruehl', 'esp', -7, 2, '20:00', 0, 0, null),
  ('p7-12', 'vb-nla-f', 'kanti', 'nuc', 'bbc', -7, 3, '19:30', 2, 3, null),
  ('p7-13', 'uh-lupl-f', 'jets-f', 'wizards', 'hueenerweid', -7, 3, '19:30', 6, 5, null),
  ('p7-15', 'hb-qhl', 'pfadi', 'wacker', 'axa', -7, 3, '19:30', 27, 26, null),
  ('p7-14', 'fb-chl', 'fcrj', 'yverdon', 'gruenfeld', -7, 4, '19:30', 0, 0, null),
  ('p7-30', 'uh-lupl-m', 'uster', 'koeniz', 'buchholz', -7, 4, '19:30', 6, 8, null),
  ('p7-04', 'uh-nlb-m', 'limmattal', 'uhcthun', 'urdorf', -7, 4, '20:00', 6, 2, null),
  ('p7-28', 'vb-nlb-f', 'volero', 'vbluzern', 'imbirch', -7, 5, '17:00', 3, 0, null),
  ('p7-07', 'hb-nlb-m', 'lakers', 'waedihorgen', 'frohberg', -7, 5, '17:30', 32, 35, null),
  ('p7-10', 'fb-sl', 'gcz', 'fcl', 'letzigrund', -7, 5, '18:00', 1, 3, null),
  ('p7-16', 'fb-sl', 'fcw', 'sion', 'schuetzenwiese', -7, 5, '18:00', 0, 1, null),
  ('p7-19', 'uh-nlb-m', 'pfanni', 'sarganserland', 'kirchwies', -7, 5, '18:00', 7, 9, null),
  ('p7-23', 'uh-lupl-m', 'jets-m', 'tigers', 'ruebisbach', -7, 5, '19:00', 9, 6, null),
  ('p7-27', 'uh-nlb-m', 'buelach', 'ticino', 'hirslen', -7, 5, '19:00', 5, 6, null),
  ('p7-01', 'fb-1l', 'wb', 'yf', 'moos', -7, 6, '14:30', 2, 3, null),
  ('p7-03', 'hb-spl1', 'gca-f', 'yellow', 'saalsporthalle', -7, 6, '15:00', 23, 25, null),
  ('p7-05', 'fb-1l', 'redstar', 'hoengg', 'brunau', -7, 6, '15:00', 0, 3, null),
  ('p7-08', 'fb-1l', 'freienbach', 'uzwil', 'chrummen', -7, 6, '15:00', 0, 0, null),
  ('p7-02', 'uh-lupl-m', 'thurgau', 'chur', 'guettingersreuti', -7, 6, '16:00', 8, 5, null),
  ('p7-06', 'vb-nlb-f', 'zuriunterland', 'aadorf', 'ruebisbach', -7, 6, '16:00', 3, 1, null),
  ('p7-11', 'uh-lupl-m', 'gc-uh', 'wasa-m', 'hardau', -7, 6, '16:00', 3, 9, null),
  ('p7-25', 'uh-nlb-m', 'zuerisee', 'fribourg', 'farlifang', -7, 6, '16:00', 6, 4, null),
  ('p7-26', 'uh-nlb-m', 'reddevils', 'adastra', 'altendorf', -7, 6, '16:00', 3, 2, null),
  ('p7-29', 'uh-lupl-m', 'hcr', 'malans', 'axa', -7, 6, '16:00', 3, 7, null),
  ('p7-18', 'fb-sl', 'fcz', 'fcb', 'letzigrund', -7, 6, '16:30', 2, 2, null),
  ('p7-09', 'uh-lupl-f', 'redants', 'beo', 'oberseen', -7, 6, '17:00', 5, 2, null),
  ('p6-01', 'hb-spl1', 'gca-f', 'rotweiss', 'saalsporthalle', -6, 2, '20:00', 34, 35, null),
  ('p6-08', 'hb-qhl', 'gca-m', 'suhr', 'saalsporthalle', -6, 3, '19:30', 24, 28, null),
  ('p6-31', 'hb-qhl', 'kadetten', 'bsv', 'bbc', -6, 3, '19:30', 32, 26, null),
  ('p6-06', 'vb-nlb-f', 'zuriunterland', 'vbmoehlin', 'ruebisbach', -6, 3, '20:15', 0, 3, null),
  ('p6-21', 'uh-nlb-m', 'zuerisee', 'fribourg', 'farlifang', -6, 4, '20:00', 9, 3, null),
  ('p6-03', 'fb-pl', 'fcbaden', 'kriens', 'esp', -6, 5, '16:00', 3, 2, null),
  ('p6-30', 'fb-1l', 'freienbach', 'thalwil', 'chrummen', -6, 5, '16:00', 3, 3, null),
  ('p6-32', 'uh-lupl-f', 'riders', 'beo', 'schwarz', -6, 5, '16:00', 6, 7, 'n.V.'),
  ('p6-12', 'vb-nlb-f', 'volero', 'vbluzern', 'imbirch', -6, 5, '17:00', 2, 3, null),
  ('p6-24', 'fb-1l', 'dietikon', 'tuggen', 'dornau', -6, 5, '17:00', 2, 1, null),
  ('p6-26', 'fb-1l', 'redstar', 'uzwil', 'brunau', -6, 5, '17:00', 0, 0, null),
  ('p6-20', 'hb-nlb-m', 'endingen', 'lakers', 'goeasy', -6, 5, '17:30', 31, 36, null),
  ('p6-13', 'fb-chl', 'fcrj', 'aarau', 'gruenfeld', -6, 5, '18:00', 3, 2, null),
  ('p6-22', 'hb-spl1', 'yellow', 'kreuzlingen', 'eulachhalle', -6, 5, '18:00', 33, 33, null),
  ('p6-04', 'uh-nlb-m', 'buelach', 'reddevils', 'hirslen', -6, 5, '19:00', 9, 4, null),
  ('p6-07', 'uh-lupl-m', 'uster', 'tigers', 'buchholz', -6, 5, '19:00', 5, 4, null),
  ('p6-11', 'uh-lupl-m', 'thurgau', 'zug-m', 'guettingersreuti', -6, 5, '19:00', 9, 10, 'n.V.'),
  ('p6-19', 'uh-nlb-m', 'limmattal', 'adastra', 'urdorf', -6, 5, '19:00', 5, 3, null),
  ('p6-28', 'uh-nlb-m', 'pfanni', 'ticino', 'kirchwies', -6, 5, '19:00', 5, 4, null),
  ('p6-29', 'uh-lupl-m', 'jets-m', 'malans', 'ruebisbach', -6, 5, '19:00', 3, 2, null),
  ('p6-16', 'hb-qhl', 'pfadi', 'otmar', 'axa', -6, 5, '19:30', 31, 29, null),
  ('p6-14', 'fb-sl', 'fcz', 'fcsg', 'letzigrund', -6, 5, '20:30', 0, 0, null),
  ('p6-09', 'uh-lupl-f', 'redants', 'laupen', 'oberseen', -6, 6, '14:00', 4, 7, null),
  ('p6-18', 'vb-nlb-f', 'aadorf', 'steinhausen', 'loehracker', -6, 6, '14:00', 1, 3, null),
  ('p6-27', 'fb-pl', 'fczu21', 'breitenrain', 'heerenschuerli', -6, 6, '14:30', 0, 3, null),
  ('p6-15', 'fb-1l', 'wb', 'linth', 'moos', -6, 6, '15:00', 1, 0, null),
  ('p6-25', 'fb-1l', 'yf', 'kosova', 'utogrund', -6, 6, '15:00', 3, 2, null),
  ('p6-10', 'vb-nla-f', 'kanti', 'nuc', 'bbc', -6, 6, '16:00', 3, 1, null),
  ('p6-17', 'uh-lupl-m', 'gc-uh', 'hcr', 'hardau', -6, 6, '16:00', 6, 8, null),
  ('p6-02', 'fb-sl', 'gcz', 'thun', 'letzigrund', -6, 6, '16:30', 3, 1, null),
  ('p6-05', 'fb-sl', 'fcw', 'sion', 'schuetzenwiese', -6, 6, '16:30', 3, 0, null),
  ('p6-23', 'uh-lupl-f', 'jets-f', 'skorpion', 'hueenerweid', -6, 6, '17:00', 6, 7, null),
  ('p5-27', 'fb-1l', 'freienbach', 'tuggen', 'chrummen', -5, 2, '20:00', 1, 3, null),
  ('p5-12', 'hb-qhl', 'kadetten', 'gca-m', 'bbc', -5, 3, '19:30', 31, 23, null),
  ('p5-15', 'hb-qhl', 'pfadi', 'rtv', 'axa', -5, 3, '19:30', 36, 34, null),
  ('p5-22', 'vb-nlb-f', 'volero', 'vbluzern', 'imbirch', -5, 3, '20:15', 3, 2, null),
  ('p5-09', 'fb-chl', 'fcrj', 'wil', 'gruenfeld', -5, 4, '19:30', 1, 2, null),
  ('p5-24', 'vb-nlb-f', 'zuriunterland', 'vbmoehlin', 'ruebisbach', -5, 5, '15:00', 0, 3, null),
  ('p5-03', 'fb-1l', 'dietikon', 'hoengg', 'dornau', -5, 5, '16:00', 2, 3, null),
  ('p5-05', 'uh-lupl-f', 'redants', 'riders', 'oberseen', -5, 5, '16:00', 6, 2, null),
  ('p5-25', 'hb-spl1', 'gca-f', 'lkzug', 'saalsporthalle', -5, 5, '16:00', 31, 35, null),
  ('p5-14', 'fb-1l', 'yf', 'kosova', 'utogrund', -5, 5, '17:00', 2, 0, null),
  ('p5-19', 'vb-nlb-f', 'aadorf', 'steinhausen', 'loehracker', -5, 5, '17:00', 0, 3, null),
  ('p5-20', 'vb-nla-f', 'kanti', 'aesch', 'bbc', -5, 5, '17:00', 3, 1, null),
  ('p5-01', 'uh-nlb-m', 'limmattal', 'adastra', 'urdorf', -5, 5, '18:00', 8, 7, null),
  ('p5-06', 'uh-nlb-m', 'reddevils', 'ticino', 'altendorf', -5, 5, '18:00', 8, 3, null),
  ('p5-18', 'fb-sl', 'gcz', 'servette', 'letzigrund', -5, 5, '18:00', 2, 1, null),
  ('p5-02', 'uh-lupl-m', 'hcr', 'wiler', 'axa', -5, 5, '19:00', 5, 7, null),
  ('p5-17', 'uh-lupl-m', 'thurgau', 'wasa-m', 'guettingersreuti', -5, 5, '19:00', 9, 4, null),
  ('p5-04', 'hb-nlb-m', 'endingen', 'waedihorgen', 'goeasy', -5, 5, '19:30', 33, 23, null),
  ('p5-16', 'fb-sl', 'fcw', 'lugano', 'schuetzenwiese', -5, 5, '20:30', 0, 2, null),
  ('p5-11', 'fb-1l', 'redstar', 'wb', 'brunau', -5, 6, '14:30', 3, 1, null),
  ('p5-26', 'fb-pl', 'fczu21', 'cham', 'heerenschuerli', -5, 6, '14:30', 2, 1, null),
  ('p5-07', 'hb-spl1', 'yellow', 'rotweiss', 'eulachhalle', -5, 6, '15:00', 29, 30, null),
  ('p5-10', 'uh-lupl-m', 'gc-uh', 'zug-m', 'hardau', -5, 6, '16:00', 5, 8, null),
  ('p5-13', 'uh-lupl-m', 'uster', 'tigers', 'buchholz', -5, 6, '16:00', 6, 4, null),
  ('p5-21', 'uh-nlb-m', 'pfanni', 'sarganserland', 'kirchwies', -5, 6, '16:00', 7, 8, null),
  ('p5-08', 'fb-sl', 'fcz', 'fcl', 'letzigrund', -5, 6, '16:30', 0, 0, null),
  ('p5-23', 'uh-lupl-f', 'jets-f', 'beo', 'hueenerweid', -5, 6, '17:00', 5, 6, null),
  ('p4-12', 'hb-nlb-m', 'endingen', 'hsbiel', 'goeasy', -4, 1, '20:15', 27, 24, null),
  ('p4-24', 'fb-1l', 'yf', 'kosova', 'utogrund', -4, 2, '20:00', 1, 3, null),
  ('p4-02', 'fb-sl', 'gcz', 'fcl', 'letzigrund', -4, 2, '20:30', 2, 0, null),
  ('p4-13', 'hb-qhl', 'kadetten', 'suhr', 'bbc', -4, 3, '19:30', 34, 29, null),
  ('p4-18', 'vb-nlb-f', 'aadorf', 'zuriunterland', 'loehracker', -4, 3, '20:15', 3, 1, null),
  ('p4-15', 'uh-lupl-m', 'uster', 'wiler', 'buchholz', -4, 4, '19:30', 6, 7, null),
  ('p4-20', 'fb-chl', 'fcrj', 'xamax', 'gruenfeld', -4, 4, '19:30', 1, 3, null),
  ('p4-28', 'uh-lupl-m', 'hcr', 'tigers', 'axa', -4, 4, '19:30', 6, 7, null),
  ('p4-17', 'vb-nlb-f', 'volero', 'vbluzern', 'imbirch', -4, 5, '15:00', 0, 3, null),
  ('p4-23', 'fb-pl', 'fczu21', 'fcbaden', 'heerenschuerli', -4, 5, '16:00', 2, 0, null),
  ('p4-14', 'fb-1l', 'wb', 'redstar', 'moos', -4, 5, '17:00', 0, 3, null),
  ('p4-01', 'uh-lupl-f', 'jets-f', 'laupen', 'hueenerweid', -4, 5, '18:00', 9, 7, null),
  ('p4-04', 'hb-qhl', 'gca-m', 'pfadi', 'saalsporthalle', -4, 5, '18:00', 23, 24, null),
  ('p4-05', 'uh-lupl-f', 'riders', 'piranha', 'schwarz', -4, 5, '18:00', 3, 4, null),
  ('p4-19', 'fb-sl', 'fcz', 'yb', 'letzigrund', -4, 5, '18:00', 1, 0, null),
  ('p4-26', 'uh-nlb-m', 'pfanni', 'sarganserland', 'kirchwies', -4, 5, '18:00', 8, 7, null),
  ('p4-07', 'hb-nlb-m', 'lakers', 'stvbaden', 'frohberg', -4, 5, '19:30', 23, 34, null),
  ('p4-03', 'fb-1l', 'freienbach', 'uzwil', 'chrummen', -4, 6, '15:00', 1, 1, null),
  ('p4-06', 'hb-spl1', 'gca-f', 'lkzug', 'saalsporthalle', -4, 6, '15:00', 33, 24, null),
  ('p4-08', 'fb-1l', 'hoengg', 'linth', 'hoenggerberg', -4, 6, '15:00', 2, 0, null),
  ('p4-10', 'hb-spl1', 'yellow', 'rotweiss', 'eulachhalle', -4, 6, '15:00', 32, 33, null),
  ('p4-11', 'uh-nlb-m', 'limmattal', 'ticino', 'urdorf', -4, 6, '16:00', 8, 7, null),
  ('p4-16', 'uh-nlb-m', 'reddevils', 'zuerisee', 'altendorf', -4, 6, '16:00', 8, 3, null),
  ('p4-21', 'uh-nlb-m', 'buelach', 'uhcthun', 'hirslen', -4, 6, '16:00', 8, 9, 'n.V.'),
  ('p4-22', 'vb-nla-f', 'kanti', 'toggenburg', 'bbc', -4, 6, '16:00', 3, 1, null),
  ('p4-25', 'uh-lupl-m', 'thurgau', 'malans', 'guettingersreuti', -4, 6, '16:00', 3, 5, null),
  ('p4-09', 'uh-lupl-m', 'jets-m', 'gc-uh', 'ruebisbach', -4, 6, '17:00', 9, 4, null),
  ('p4-27', 'uh-lupl-f', 'redants', 'wizards', 'oberseen', -4, 6, '17:00', 8, 5, null),
  ('p3-27', 'hb-qhl', 'pfadi', 'suhr', 'axa', -3, 2, '19:30', 25, 29, null),
  ('p3-13', 'fb-1l', 'wb', 'uzwil', 'moos', -3, 2, '20:00', 3, 3, null),
  ('p3-16', 'fb-1l', 'yf', 'thalwil', 'utogrund', -3, 2, '20:00', 2, 1, null),
  ('p3-26', 'fb-1l', 'redstar', 'linth', 'brunau', -3, 2, '20:00', 3, 3, null),
  ('p3-18', 'fb-sl', 'fcz', 'fcsg', 'letzigrund', -3, 2, '20:30', 3, 3, null),
  ('p3-05', 'uh-lupl-f', 'jets-f', 'skorpion', 'hueenerweid', -3, 3, '19:30', 4, 5, null),
  ('p3-08', 'vb-nla-f', 'kanti', 'duedingen', 'bbc', -3, 3, '19:30', 3, 1, null),
  ('p3-03', 'fb-chl', 'fcrj', 'wil', 'gruenfeld', -3, 4, '19:30', 3, 3, null),
  ('p3-06', 'uh-lupl-m', 'uster', 'zug-m', 'buchholz', -3, 4, '19:30', 8, 3, null),
  ('p3-30', 'uh-nlb-m', 'limmattal', 'ticino', 'urdorf', -3, 4, '20:00', 4, 5, 'n.P.'),
  ('p3-04', 'uh-lupl-f', 'riders', 'beo', 'schwarz', -3, 5, '16:00', 3, 9, null),
  ('p3-15', 'fb-1l', 'dietikon', 'freienbach', 'dornau', -3, 5, '16:00', 1, 1, null),
  ('p3-22', 'fb-pl', 'fczu21', 'biel', 'heerenschuerli', -3, 5, '16:00', 1, 2, null),
  ('p3-25', 'hb-spl1', 'yellow', 'lkzug', 'eulachhalle', -3, 5, '16:00', 25, 32, null),
  ('p3-20', 'uh-lupl-m', 'hcr', 'koeniz', 'axa', -3, 5, '17:00', 3, 7, null),
  ('p3-29', 'vb-nlb-f', 'aadorf', 'steinhausen', 'loehracker', -3, 5, '17:00', 1, 3, null),
  ('p3-07', 'hb-nlb-m', 'lakers', 'endingen', 'frohberg', -3, 5, '17:30', 23, 32, null),
  ('p3-01', 'hb-qhl', 'gca-m', 'rtv', 'saalsporthalle', -3, 5, '18:00', 36, 28, null),
  ('p3-14', 'uh-nlb-m', 'reddevils', 'zuerisee', 'altendorf', -3, 5, '18:00', 3, 7, null),
  ('p3-17', 'uh-nlb-m', 'pfanni', 'sarganserland', 'kirchwies', -3, 5, '18:00', 6, 8, null),
  ('p3-12', 'vb-nlb-f', 'volero', 'vbluzern', 'imbirch', -3, 6, '14:00', 3, 1, null),
  ('p3-23', 'vb-nlb-f', 'zuriunterland', 'vbmoehlin', 'ruebisbach', -3, 6, '14:00', 3, 1, null),
  ('p3-21', 'fb-1l', 'hoengg', 'tuggen', 'hoenggerberg', -3, 6, '15:00', 0, 3, null),
  ('p3-09', 'uh-lupl-m', 'thurgau', 'gc-uh', 'guettingersreuti', -3, 6, '16:00', 8, 2, null),
  ('p3-10', 'uh-nlb-m', 'buelach', 'uhcthun', 'hirslen', -3, 6, '16:00', 9, 5, null),
  ('p3-28', 'hb-qhl', 'kadetten', 'wacker', 'bbc', -3, 6, '16:00', 24, 33, null),
  ('p3-02', 'fb-sl', 'fcw', 'yb', 'schuetzenwiese', -3, 6, '16:30', 3, 2, null),
  ('p3-11', 'fb-sl', 'gcz', 'lugano', 'letzigrund', -3, 6, '16:30', 1, 0, null),
  ('p3-19', 'uh-lupl-m', 'jets-m', 'chur', 'ruebisbach', -3, 6, '17:00', 3, 5, null),
  ('p3-24', 'uh-lupl-f', 'redants', 'laupen', 'oberseen', -3, 6, '17:00', 6, 8, null),
  ('p2-25', 'hb-nlb-m', 'lakers', 'gossau', 'frohberg', -2, 1, '20:15', 25, 28, null),
  ('p2-22', 'hb-qhl', 'gca-m', 'wacker', 'saalsporthalle', -2, 2, '19:30', 31, 25, null),
  ('p2-21', 'hb-qhl', 'kadetten', 'suhr', 'bbc', -2, 3, '19:30', 33, 31, null),
  ('p2-07', 'vb-nlb-f', 'aadorf', 'volero', 'loehracker', -2, 5, '15:00', 2, 3, null),
  ('p2-12', 'fb-1l', 'redstar', 'tuggen', 'brunau', -2, 5, '16:00', 3, 0, null),
  ('p2-05', 'fb-1l', 'wb', 'linth', 'moos', -2, 5, '17:00', 1, 1, null),
  ('p2-06', 'fb-1l', 'yf', 'uzwil', 'utogrund', -2, 5, '17:00', 3, 0, null),
  ('p2-08', 'vb-nla-f', 'kanti', 'toggenburg', 'bbc', -2, 5, '17:00', 2, 3, null),
  ('p2-27', 'fb-1l', 'dietikon', 'kosova', 'dornau', -2, 5, '17:00', 1, 3, null),
  ('p2-01', 'fb-pl', 'fczu21', 'kriens', 'heerenschuerli', -2, 5, '17:30', 0, 0, null),
  ('p2-03', 'fb-sl', 'fcz', 'fcl', 'letzigrund', -2, 5, '18:00', 2, 3, null),
  ('p2-09', 'hb-spl1', 'yellow', 'lkzug', 'eulachhalle', -2, 5, '18:00', 34, 23, null),
  ('p2-29', 'fb-chl', 'fcrj', 'vaduz', 'gruenfeld', -2, 5, '18:00', 3, 3, null),
  ('p2-10', 'uh-nlb-m', 'buelach', 'fribourg', 'hirslen', -2, 5, '19:00', 6, 2, null),
  ('p2-18', 'uh-lupl-m', 'jets-m', 'koeniz', 'ruebisbach', -2, 5, '19:00', 6, 9, null),
  ('p2-23', 'uh-lupl-m', 'thurgau', 'uster', 'guettingersreuti', -2, 5, '19:00', 2, 9, null),
  ('p2-13', 'hb-qhl', 'pfadi', 'bsv', 'axa', -2, 5, '19:30', 25, 34, null),
  ('p2-11', 'uh-lupl-f', 'redants', 'zug-f', 'oberseen', -2, 6, '14:00', 7, 8, null),
  ('p2-19', 'fb-sl', 'gcz', 'lausanne', 'letzigrund', -2, 6, '14:00', 2, 0, null),
  ('p2-15', 'fb-1l', 'hoengg', 'thalwil', 'hoenggerberg', -2, 6, '14:30', 1, 0, null),
  ('p2-30', 'fb-pl', 'fcbaden', 'bruehl', 'esp', -2, 6, '14:30', 0, 0, null),
  ('p2-14', 'hb-spl1', 'gca-f', 'spono', 'saalsporthalle', -2, 6, '15:00', 34, 35, null),
  ('p2-16', 'vb-nlb-f', 'zuriunterland', 'vbmoehlin', 'ruebisbach', -2, 6, '16:00', 0, 3, null),
  ('p2-17', 'uh-nlb-m', 'limmattal', 'sarganserland', 'urdorf', -2, 6, '16:00', 5, 6, 'n.P.'),
  ('p2-20', 'uh-nlb-m', 'reddevils', 'ticino', 'altendorf', -2, 6, '16:00', 4, 6, null),
  ('p2-26', 'uh-nlb-m', 'zuerisee', 'adastra', 'farlifang', -2, 6, '16:00', 8, 3, null),
  ('p2-28', 'uh-nlb-m', 'pfanni', 'uhcthun', 'kirchwies', -2, 6, '16:00', 4, 3, null),
  ('p2-02', 'uh-lupl-m', 'gc-uh', 'hcr', 'hardau', -2, 6, '17:00', 9, 8, null),
  ('p2-04', 'uh-lupl-f', 'jets-f', 'skorpion', 'hueenerweid', -2, 6, '17:00', 2, 7, null),
  ('p2-24', 'uh-lupl-f', 'riders', 'beo', 'schwarz', -2, 6, '17:00', 8, 2, null),
  ('p1-11', 'hb-qhl', 'kadetten', 'otmar', 'bbc', -1, 2, '19:30', 32, 30, null),
  ('p1-02', 'hb-spl1', 'yellow', 'gca-f', 'eulachhalle', -1, 2, '20:00', 36, 25, null),
  ('p1-09', 'uh-lupl-f', 'jets-f', 'wizards', 'hueenerweid', -1, 3, '19:30', 5, 4, null),
  ('p1-24', 'hb-qhl', 'pfadi', 'gca-m', 'axa', -1, 3, '19:30', 32, 27, null),
  ('p1-23', 'vb-nlb-f', 'zuriunterland', 'vbmoehlin', 'ruebisbach', -1, 3, '20:15', 3, 1, null),
  ('p1-07', 'uh-nlb-m', 'limmattal', 'sarganserland', 'urdorf', -1, 4, '20:00', 3, 5, null),
  ('p1-17', 'fb-chl', 'fcrj', 'vaduz', 'gruenfeld', -1, 4, '20:15', 2, 2, null),
  ('p1-10', 'fb-1l', 'dietikon', 'hoengg', 'dornau', -1, 5, '17:00', 0, 1, null),
  ('p1-21', 'vb-nla-f', 'kanti', 'toggenburg', 'bbc', -1, 5, '17:00', 3, 0, null),
  ('p1-22', 'fb-sl', 'fcw', 'sion', 'schuetzenwiese', -1, 5, '18:00', 1, 3, null),
  ('p1-13', 'uh-lupl-m', 'uster', 'zug-m', 'buchholz', -1, 5, '19:00', 5, 9, null),
  ('p1-01', 'hb-nlb-m', 'lakers', 'gossau', 'frohberg', -1, 5, '19:30', 31, 32, null),
  ('p1-05', 'hb-nlb-m', 'endingen', 'waedihorgen', 'goeasy', -1, 5, '19:30', 32, 31, null),
  ('p1-19', 'uh-lupl-m', 'thurgau', 'koeniz', 'guettingersreuti', -1, 5, '19:30', 8, 5, null),
  ('p1-03', 'vb-nlb-f', 'volero', 'vbluzern', 'imbirch', -1, 6, '14:00', 3, 2, null),
  ('p1-25', 'vb-nlb-f', 'aadorf', 'steinhausen', 'loehracker', -1, 6, '14:00', 3, 2, null),
  ('p1-04', 'fb-pl', 'fczu21', 'fcbaden', 'heerenschuerli', -1, 6, '14:30', 3, 0, null),
  ('p1-08', 'fb-1l', 'yf', 'wb', 'utogrund', -1, 6, '15:00', 2, 2, null),
  ('p1-16', 'fb-1l', 'redstar', 'uzwil', 'brunau', -1, 6, '15:00', 2, 0, null),
  ('p1-14', 'uh-lupl-m', 'jets-m', 'wasa-m', 'ruebisbach', -1, 6, '16:00', 3, 4, null),
  ('p1-18', 'uh-nlb-m', 'zuerisee', 'pfanni', 'farlifang', -1, 6, '16:00', 2, 3, 'n.V.'),
  ('p1-20', 'uh-nlb-m', 'reddevils', 'fribourg', 'altendorf', -1, 6, '16:00', 5, 8, null),
  ('p1-12', 'fb-sl', 'fcz', 'gcz', 'letzigrund', -1, 6, '16:30', 3, 1, null),
  ('p1-06', 'uh-lupl-m', 'hcr', 'malans', 'axa', -1, 6, '17:00', 7, 6, null),
  ('p1-15', 'uh-lupl-f', 'redants', 'riders', 'oberseen', -1, 6, '17:00', 3, 2, null),
  ('w0-11', 'hb-nlb-m', 'endingen', 'stvbaden', 'goeasy', 0, 1, '20:15', null, null, null),
  ('w0-18', 'hb-qhl', 'gca-m', 'rtv', 'saalsporthalle', 0, 2, '19:30', null, null, null),
  ('w0-06', 'uh-lupl-m', 'hcr', 'tigers', 'axa', 0, 4, '19:30', null, null, null),
  ('w0-09', 'fb-chl', 'fcrj', 'aarau', 'gruenfeld', 0, 4, '20:15', null, null, null),
  ('w0-23', 'vb-nlb-f', 'volero', 'vbmoehlin', 'imbirch', 0, 5, '15:00', null, null, null),
  ('w0-26', 'vb-nlb-f', 'zuriunterland', 'vbluzern', 'ruebisbach', 0, 5, '15:00', null, null, null),
  ('w0-07', 'hb-spl1', 'yellow', 'kreuzlingen', 'eulachhalle', 0, 5, '16:00', null, null, null),
  ('w0-12', 'fb-1l', 'wb', 'hoengg', 'moos', 0, 5, '17:00', null, null, null),
  ('w0-13', 'fb-pl', 'fczu21', 'breitenrain', 'heerenschuerli', 0, 5, '17:30', null, null, null),
  ('w0-02', 'fb-sl', 'fcz', 'lausanne', 'letzigrund', 0, 5, '18:00', null, null, null),
  ('w0-16', 'hb-spl1', 'gca-f', 'spono', 'saalsporthalle', 0, 5, '18:00', null, null, null),
  ('w0-17', 'hb-qhl', 'pfadi', 'kadetten', 'axa', 0, 5, '18:00', null, null, null),
  ('w0-20', 'uh-nlb-m', 'limmattal', 'sarganserland', 'urdorf', 0, 5, '18:00', null, null, null),
  ('w0-22', 'uh-lupl-f', 'riders', 'jets-f', 'schwarz', 0, 5, '18:00', null, null, null),
  ('w0-04', 'uh-lupl-m', 'jets-m', 'gc-uh', 'ruebisbach', 0, 5, '19:00', null, null, null),
  ('w0-29', 'uh-nlb-m', 'zuerisee', 'ticino', 'farlifang', 0, 5, '19:00', null, null, null),
  ('w0-24', 'uh-lupl-m', 'uster', 'chur', 'buchholz', 0, 5, '19:30', null, null, null),
  ('w0-21', 'fb-sl', 'gcz', 'yb', 'letzigrund', 0, 6, '14:00', null, null, null),
  ('w0-03', 'fb-1l', 'yf', 'redstar', 'utogrund', 0, 6, '14:30', null, null, null),
  ('w0-05', 'fb-1l', 'freienbach', 'tuggen', 'chrummen', 0, 6, '14:30', null, null, null),
  ('w0-27', 'fb-pl', 'fcbaden', 'kriens', 'esp', 0, 6, '14:30', null, null, null),
  ('w0-15', 'vb-nla-f', 'kanti', 'nuc', 'bbc', 0, 6, '15:00', null, null, null),
  ('w0-19', 'fb-1l', 'dietikon', 'thalwil', 'dornau', 0, 6, '15:00', null, null, null),
  ('w0-01', 'uh-nlb-m', 'reddevils', 'buelach', 'altendorf', 0, 6, '16:00', null, null, null),
  ('w0-08', 'vb-nlb-f', 'aadorf', 'glaronia', 'loehracker', 0, 6, '16:00', null, null, null),
  ('w0-28', 'fb-sl', 'fcw', 'sion', 'schuetzenwiese', 0, 6, '16:30', null, null, null),
  ('w0-10', 'uh-lupl-m', 'thurgau', 'wasa-m', 'guettingersreuti', 0, 6, '17:00', null, null, null),
  ('w0-14', 'hb-nlb-m', 'lakers', 'moehlin', 'frohberg', 0, 6, '17:00', null, null, null),
  ('w0-25', 'uh-lupl-f', 'redants', 'wizards', 'oberseen', 0, 6, '17:00', null, null, null),
  ('w1-16', 'fb-1l', 'yf', 'redstar', 'utogrund', 1, 2, '20:00', null, null, null),
  ('w1-21', 'fb-pl', 'fcbaden', 'breitenrain', 'esp', 1, 2, '20:00', null, null, null),
  ('w1-09', 'fb-sl', 'fcz', 'fcw', 'letzigrund', 1, 2, '20:30', null, null, null),
  ('w1-08', 'hb-qhl', 'pfadi', 'hckl', 'axa', 1, 3, '19:30', null, null, null),
  ('w1-17', 'vb-nlb-f', 'zuriunterland', 'volero', 'ruebisbach', 1, 3, '20:15', null, null, null),
  ('w1-18', 'vb-nlb-f', 'aadorf', 'vbluzern', 'loehracker', 1, 3, '20:15', null, null, null),
  ('w1-13', 'uh-nlb-m', 'limmattal', 'uhcthun', 'urdorf', 1, 4, '20:00', null, null, null),
  ('w1-03', 'fb-chl', 'fcrj', 'xamax', 'gruenfeld', 1, 4, '20:15', null, null, null),
  ('w1-06', 'fb-1l', 'wb', 'hoengg', 'moos', 1, 5, '16:00', null, null, null),
  ('w1-10', 'fb-1l', 'dietikon', 'freienbach', 'dornau', 1, 5, '17:00', null, null, null),
  ('w1-19', 'uh-lupl-m', 'uster', 'gc-uh', 'buchholz', 1, 5, '17:00', null, null, null),
  ('w1-01', 'hb-nlb-m', 'lakers', 'hsbiel', 'frohberg', 1, 5, '17:30', null, null, null),
  ('w1-02', 'uh-nlb-m', 'buelach', 'adastra', 'hirslen', 1, 5, '18:00', null, null, null),
  ('w1-05', 'fb-sl', 'gcz', 'fcb', 'letzigrund', 1, 5, '18:00', null, null, null),
  ('w1-15', 'vb-nla-f', 'kanti', 'vblugano', 'bbc', 1, 5, '18:00', null, null, null),
  ('w1-23', 'hb-spl1', 'yellow', 'lcbruehl', 'eulachhalle', 1, 5, '18:00', null, null, null),
  ('w1-07', 'uh-lupl-m', 'thurgau', 'koeniz', 'guettingersreuti', 1, 5, '19:00', null, null, null),
  ('w1-14', 'uh-nlb-m', 'zuerisee', 'reddevils', 'farlifang', 1, 5, '19:00', null, null, null),
  ('w1-22', 'uh-lupl-m', 'hcr', 'jets-m', 'axa', 1, 5, '19:00', null, null, null),
  ('w1-12', 'hb-nlb-m', 'endingen', 'gossau', 'goeasy', 1, 5, '19:30', null, null, null),
  ('w1-04', 'hb-qhl', 'gca-m', 'kadetten', 'saalsporthalle', 1, 6, '16:00', null, null, null),
  ('w1-20', 'uh-nlb-m', 'pfanni', 'ticino', 'kirchwies', 1, 6, '16:00', null, null, null),
  ('w1-11', 'uh-lupl-f', 'jets-f', 'riders', 'hueenerweid', 1, 6, '17:00', null, null, null),
  ('w2-08', 'fb-1l', 'dietikon', 'freienbach', 'dornau', 2, 2, '20:00', null, null, null),
  ('w2-11', 'fb-sl', 'gcz', 'fcl', 'letzigrund', 2, 2, '20:30', null, null, null),
  ('w2-16', 'hb-qhl', 'pfadi', 'rtv', 'axa', 2, 3, '19:30', null, null, null),
  ('w2-09', 'fb-1l', 'yf', 'tuggen', 'utogrund', 2, 5, '16:00', null, null, null),
  ('w2-15', 'hb-spl1', 'gca-f', 'spono', 'saalsporthalle', 2, 5, '16:00', null, null, null),
  ('w2-28', 'fb-pl', 'fcbaden', 'cham', 'esp', 2, 5, '16:00', null, null, null),
  ('w2-14', 'fb-1l', 'hoengg', 'kosova', 'hoenggerberg', 2, 5, '17:00', null, null, null),
  ('w2-24', 'vb-nlb-f', 'aadorf', 'glaronia', 'loehracker', 2, 5, '17:00', null, null, null),
  ('w2-25', 'hb-nlb-m', 'endingen', 'stvbaden', 'goeasy', 2, 5, '17:30', null, null, null),
  ('w2-04', 'uh-nlb-m', 'reddevils', 'sarganserland', 'altendorf', 2, 5, '18:00', null, null, null),
  ('w2-05', 'fb-sl', 'fcz', 'lausanne', 'letzigrund', 2, 5, '18:00', null, null, null),
  ('w2-22', 'hb-qhl', 'kadetten', 'otmar', 'bbc', 2, 5, '18:00', null, null, null),
  ('w2-23', 'uh-nlb-m', 'pfanni', 'adastra', 'kirchwies', 2, 5, '18:00', null, null, null),
  ('w2-17', 'uh-lupl-m', 'jets-m', 'thurgau', 'ruebisbach', 2, 5, '19:00', null, null, null),
  ('w2-27', 'hb-nlb-m', 'lakers', 'gossau', 'frohberg', 2, 5, '19:30', null, null, null),
  ('w2-02', 'uh-lupl-f', 'jets-f', 'skorpion', 'hueenerweid', 2, 6, '14:00', null, null, null),
  ('w2-26', 'uh-lupl-f', 'redants', 'beo', 'oberseen', 2, 6, '14:00', null, null, null),
  ('w2-21', 'fb-chl', 'fcrj', 'vaduz', 'gruenfeld', 2, 6, '14:15', null, null, null),
  ('w2-03', 'fb-pl', 'fczu21', 'breitenrain', 'heerenschuerli', 2, 6, '14:30', null, null, null),
  ('w2-13', 'fb-1l', 'redstar', 'linth', 'brunau', 2, 6, '14:30', null, null, null),
  ('w2-10', 'vb-nla-f', 'kanti', 'geneve', 'bbc', 2, 6, '15:00', null, null, null),
  ('w2-30', 'hb-spl1', 'yellow', 'lkzug', 'eulachhalle', 2, 6, '15:00', null, null, null),
  ('w2-01', 'uh-nlb-m', 'buelach', 'ticino', 'hirslen', 2, 6, '16:00', null, null, null),
  ('w2-07', 'uh-lupl-m', 'uster', 'tigers', 'buchholz', 2, 6, '16:00', null, null, null),
  ('w2-12', 'vb-nlb-f', 'zuriunterland', 'vbluzern', 'ruebisbach', 2, 6, '16:00', null, null, null),
  ('w2-18', 'vb-nlb-f', 'volero', 'steinhausen', 'imbirch', 2, 6, '16:00', null, null, null),
  ('w2-19', 'uh-lupl-m', 'hcr', 'gc-uh', 'axa', 2, 6, '16:00', null, null, null),
  ('w2-20', 'uh-nlb-m', 'limmattal', 'zuerisee', 'urdorf', 2, 6, '16:00', null, null, null),
  ('w2-29', 'hb-qhl', 'gca-m', 'wacker', 'saalsporthalle', 2, 6, '16:00', null, null, null),
  ('w2-06', 'fb-sl', 'fcw', 'yb', 'schuetzenwiese', 2, 6, '16:30', null, null, null),
  ('w2-31', 'uh-lupl-f', 'riders', 'zug-f', 'schwarz', 2, 6, '17:00', null, null, null)
) as m (id, league_id, home, away, venue, week, weekday, kickoff, rh, ra, rn);
