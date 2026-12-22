-- Der Spielplan kommt aus dem Kalender: Die Funktion «calendar» auf dem Server
-- holt ihn ab und schreibt ihn mit calendar_apply, ganz oder gar nicht. Für
-- Teams mit verbundenem Kalender nimmt die Datenbank von der App keine Termine
-- mehr an. Läuft nach place-venue.sql, lässt sich mehrfach ausführen.
-- Reihenfolge: dieses SQL, dann die Funktion, dann die App, dann calendar-cron.sql.
begin;

alter table public.teams
  add column if not exists calendar_name text,
  add column if not exists calendar_by uuid references public.profiles on delete set null,
  add column if not exists calendar_tried_at timestamptz,
  add column if not exists calendar_synced_at timestamptz,
  add column if not exists calendar_error text;
-- Ortstext aus dem Kalender: Bleibt er gleich, bleibt auch eine von Hand gewählte Halle
alter table public.matches add column if not exists place_text text;

-- «Forum Sumiswald AG» ohne Ortsangabe: Der Ort steht vor der Rechtsform
update public.venues set city = (regexp_match(name, '(\S+)\s+(?:AG|SA|GmbH)$'))[1]
where city in ('AG', 'SA', 'GmbH') and name ~ '\S\s+\S+\s+(AG|SA|GmbH)$';

create or replace function private.calendar_led(team text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teams where id = team and calendar_url is not null)
$$;
revoke all on function private.calendar_led(text) from public, anon;
grant execute on function private.calendar_led(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Was die App noch selbst schreibt: Spiele ohne Kennung des Verbands und ohne
-- Resultat. Geht eine Seite über den Kalender, nur was schon gespielt ist
-- («Posten»), keine kommenden Termine.
revoke insert, update on public.matches from authenticated;
grant insert (id, league_id, home_team_id, away_team_id, venue_id, start_at, kind, created_by) on public.matches to authenticated;
drop policy if exists "Mitglieder führen Spiele nach" on public.matches;
drop policy if exists "Angemeldete erfassen Spiele" on public.matches;
create policy "Angemeldete erfassen Spiele" on public.matches for insert to authenticated
  with check (
    created_by = (select auth.uid())
    -- Zehn Minuten Luft für Handys, deren Uhr vorgeht
    and (start_at <= now() + interval '10 minutes' or not (private.calendar_led(home_team_id) or private.calendar_led(away_team_id)))
  );

-- Den Kalender verbindet nur der Server, nachdem er ihn gelesen hat
revoke insert, update on public.teams from authenticated;
grant insert (id, name, label, league_id, venue_id, created_by, opponent, guest) on public.teams to authenticated;
grant update (name, label, color, crest_url) on public.teams to authenticated;

-- ---------------------------------------------------------------------------
-- Nur für den Server (service_role)

-- Fällige Teams reservieren, damit zwei Abgleiche sich nicht in die Quere kommen
create or replace function public.calendar_claim(only_teams text[] default null, older interval default '6 hours', at_most int default 20)
returns table (id text, calendar_url text)
language sql volatile security definer set search_path = '' as $$
  update public.teams t set calendar_tried_at = now()
  where t.id in (
    select d.id from public.teams d
    where d.calendar_url is not null
      and (only_teams is null or d.id = any (only_teams))
      and (d.calendar_tried_at is null or d.calendar_tried_at < now() - older)
      and exists (select 1 from public.team_members m where m.team_id = d.id and m.user_id is not null)
    order by d.calendar_tried_at nulls first
    limit least(at_most, 50)
    for update skip locked
  )
  returning t.id, t.calendar_url
$$;

create or replace function public.calendar_failed(team text, reason text) returns void
language sql volatile security definer set search_path = '' as $$
  update public.teams set calendar_error = left(reason, 200) where id = team
$$;

-- Führt einen Auftrag aus (ImportPlan in src/domain/calendarImport.ts).
-- actor: wer verbindet oder importiert; beim Abgleich von selbst null.
create or replace function public.calendar_apply(plan jsonb, actor uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  link text := plan ->> 'link';
  target text := plan ->> 'team';
  league text;
  now_url text;
  writer uuid;
  item jsonb;
  hall text;
  rival text;
  halls jsonb := '{}';
  new_halls int := 0;
  added int := 0;
  moved int := 0;
  m public.matches;
begin
  -- Einer nach dem anderen: So entstehen Gegner und Hallen nicht doppelt
  perform pg_advisory_xact_lock(hashtext('calendar_apply'));

  for item in select * from jsonb_array_elements(coalesce(plan -> 'venues', '[]')) loop
    select v.id into hall from public.venues v
    where regexp_replace(lower(v.name), '[^[:alnum:]]+', ' ', 'g') = regexp_replace(lower(item ->> 'name'), '[^[:alnum:]]+', ' ', 'g')
      and lower(trim(v.city)) = lower(trim(item ->> 'city'))
    order by v.approx, v.created_at limit 1;
    if hall is null then
      insert into public.venues (name, city, canton, kind, lat, lng, approx, created_by)
      values (left(trim(item ->> 'name'), 120), left(trim(item ->> 'city'), 80), item ->> 'canton', 'halle',
              (item ->> 'lat')::double precision, (item ->> 'lng')::double precision, (item ->> 'approx')::boolean, actor)
      returning id into hall;
      new_halls := new_halls + 1;
    end if;
    halls := halls || jsonb_build_object(item ->> 'key', hall);
  end loop;

  for item in select * from jsonb_array_elements(coalesce(plan -> 'place', '[]')) loop
    update public.venues set lat = (item ->> 'lat')::double precision, lng = (item ->> 'lng')::double precision, canton = item ->> 'canton', country = null, approx = false
    where id = item ->> 'id' and approx;
  end loop;

  if target is null then
    item := plan -> 'create';
    select id into league from public.leagues
    where sport = item ->> 'sport' and lower(name) = lower(trim(item ->> 'league')) limit 1;
    if league is null then
      insert into public.leagues (sport, name, created_by) values (item ->> 'sport', trim(item ->> 'league'), actor) returning id into league;
    end if;
    -- Jemand war im selben Moment schneller
    select id into target from public.teams
    where league_id = league and not guest and lower(name) = lower(trim(item ->> 'name')) and lower(coalesce(label, '')) = lower(coalesce(trim(item ->> 'label'), ''))
      and calendar_url is not distinct from link
    limit 1;
    if target is null then
      insert into public.teams (name, label, league_id, venue_id, created_by)
      values (left(trim(item ->> 'name'), 80), nullif(left(trim(item ->> 'label'), 40), ''), league, coalesce(halls ->> (item ->> 'venue'), item ->> 'venue'), actor)
      returning id into target;
    end if;
  end if;

  select calendar_url, league_id, coalesce(actor, calendar_by) into now_url, league, writer from public.teams where id = target for update;
  if not found then raise exception 'Team unbekannt'; end if;
  -- Eine Datei ist kein Kalender des Verbands
  if link is null and now_url is not null then raise exception 'Der Spielplan kommt aus dem verbundenen Kalender'; end if;
  if link is distinct from now_url and exists (select 1 from public.teams where calendar_url = link and id <> target) then
    raise exception 'Dieser Kalender ist schon mit einem anderen Team verbunden';
  end if;

  if actor is not null then
    insert into public.team_members (team_id, user_id) values (target, actor) on conflict (team_id, user_id) do nothing;
  end if;

  for item in select * from jsonb_array_elements(coalesce(plan -> 'games', '[]')) loop
    hall := coalesce(halls ->> (item ->> 'venue'), item ->> 'venue');
    if item ->> 'match' is not null then
      select * into m from public.matches where id = item ->> 'match' for update;
      continue when not found;
      continue when link is null and (private.calendar_led(m.home_team_id) or private.calendar_led(m.away_team_id));
      if coalesce((item ->> 'takeSide')::boolean, false) then
        continue when target in (m.home_team_id, m.away_team_id);
        if (item ->> 'home')::boolean then m.home_team_id := target; else m.away_team_id := target; end if;
        added := added + 1;
      elsif m.start_at <> (item ->> 'start')::timestamptz or m.venue_id <> hall then
        moved := moved + 1;
      end if;
      update public.matches x set
        home_team_id = m.home_team_id, away_team_id = m.away_team_id, start_at = (item ->> 'start')::timestamptz, venue_id = hall, place_text = item ->> 'place',
        external_id = coalesce(x.external_id, case when not exists (select 1 from public.matches o where o.external_id = item ->> 'uid') then item ->> 'uid' end)
      where x.id = m.id;
    else
      continue when exists (
        select 1 from public.matches o where o.start_at = (item ->> 'start')::timestamptz and target in (o.home_team_id, o.away_team_id));
      rival := item ->> 'opponent';
      if rival is null then
        select id into rival from public.teams
        where league_id = league and id <> target and not guest and lower(trim(name || ' ' || coalesce(label, ''))) = lower(item ->> 'opponentName')
        order by opponent limit 1;
      end if;
      if rival is null then
        insert into public.teams (name, league_id, created_by, opponent) values (item ->> 'opponentName', league, writer, true) returning id into rival;
      end if;
      continue when link is null and private.calendar_led(rival);
      insert into public.matches (league_id, home_team_id, away_team_id, venue_id, start_at, external_id, place_text, created_by)
      values (league, case when (item ->> 'home')::boolean then target else rival end, case when (item ->> 'home')::boolean then rival else target end,
              hall, (item ->> 'start')::timestamptz, item ->> 'uid', item ->> 'place', writer)
      on conflict (external_id) do nothing;
      if found then added := added + 1; end if;
    end if;
  end loop;

  if link is not null then
    update public.teams set calendar_url = link, calendar_name = coalesce(plan ->> 'calendarName', calendar_name),
      calendar_by = coalesce(actor, calendar_by), calendar_tried_at = now(), calendar_synced_at = now(), calendar_error = null
    where id = target;
  end if;
  return jsonb_build_object('teamId', target, 'added', added, 'moved', moved, 'halls', new_halls);
end $$;

revoke all on function public.calendar_claim(text[], interval, int), public.calendar_failed(text, text), public.calendar_apply(jsonb, uuid) from public, anon, authenticated;
grant execute on function public.calendar_claim(text[], interval, int), public.calendar_failed(text, text), public.calendar_apply(jsonb, uuid) to service_role;

-- Zum Zuordnen liest die Funktion; schreiben kann sie nur über die Funktionen oben
grant usage on schema public to service_role;
grant select on public.leagues, public.teams, public.venues, public.matches, public.team_members to service_role;

commit;
notify pgrst, 'reload schema';
