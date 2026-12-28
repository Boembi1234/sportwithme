-- Mitteilungen aufs Handy (Web-Push). Läuft nach cheer.sql und lässt sich
-- mehrfach ausführen. Reihenfolge: dieses SQL, dann die Funktion «push», dann
-- die App, zuletzt push-cron.sql.
--
-- Trigger und der Zeitplan legen Zeilen in private.push_queue. Eine Zeile sagt
-- nur, worum es geht. Text und Empfänger-Geräte entstehen erst beim Versand
-- (push_take): Was inzwischen zurückgenommen, gelöscht oder blockiert ist,
-- geht nicht mehr raus.
begin;

-- Schlüsselpaar für den Versand. Die Funktion «push» legt es beim ersten Lauf an
create table if not exists private.push_keys (
  one boolean primary key default true check (one),
  public_key text not null,
  private_key jsonb not null,
  created_at timestamptz not null default now()
);

-- Ein Gerät pro Zeile
create table if not exists private.push_devices (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 80 and 100),
  auth text not null check (char_length(auth) between 16 and 40),
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create index if not exists push_devices_user on private.push_devices (user_id);

-- Was jemand nicht möchte; ohne Zeile ist alles eingeschaltet
create table if not exists private.push_off (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  topics text[] not null default '{}'
);

create table if not exists private.push_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- start, result, cheer, comment, friend, friends, invite, team, ask, hello
  kind text not null,
  -- 'm:<Spiel>', 'c:<Wettkampf>', 't:<Team>' oder ein Kommentar
  ref text,
  actor uuid references public.profiles (id) on delete cascade,
  -- Dasselbe wird nie zweimal gemeldet
  key text not null,
  -- Was zusammen in eine Mitteilung kommt, und wie lange danach Ruhe ist
  grp text not null,
  gap interval not null default '0',
  due_at timestamptz not null,
  sent_at timestamptz,
  tries int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, key)
);
create index if not exists push_queue_due on private.push_queue (due_at) where sent_at is null;
create index if not exists push_queue_grp on private.push_queue (user_id, grp);

alter table private.push_keys enable row level security;
alter table private.push_devices enable row level security;
alter table private.push_off enable row level security;
alter table private.push_queue enable row level security;
revoke all on private.push_keys, private.push_devices, private.push_off, private.push_queue from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helfer

create or replace function private.is_blocked_pair(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

-- Nachts ist Ruhe: von 22 bis 8 Uhr wartet alles bis zum Morgen
create or replace function private.push_awake(at timestamptz) returns timestamptz
language sql stable set search_path = '' as $$
  select case
    when extract(hour from l) >= 22 then (date_trunc('day', l) + interval '1 day 8 hours') at time zone 'Europe/Zurich'
    when extract(hour from l) < 8 then (date_trunc('day', l) + interval '8 hours') at time zone 'Europe/Zurich'
    else at end
  from (select at at time zone 'Europe/Zurich' as l) x
$$;

create or replace function private.push_topic(kind text) returns text
language sql immutable set search_path = '' as $$
  select case kind when 'start' then 'start' when 'result' then 'result' when 'ask' then 'ask'
    when 'cheer' then 'cheer' when 'comment' then 'cheer' when 'hello' then 'hello' else 'request' end
$$;

create or replace function private.push_wants(person uuid, kind text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.push_devices d where d.user_id = person)
    and not exists (select 1 from private.push_off o where o.user_id = person and private.push_topic(kind) = any (o.topics))
$$;

-- Eine Zeile einreihen. Ohne Gerät, bei Abgestelltem und unter Blockierten passiert nichts
create or replace function private.push_add(person uuid, in_kind text, in_ref text, in_actor uuid, in_key text, in_grp text, wait interval default '0', in_gap interval default '0')
returns void language plpgsql security definer set search_path = '' as $$
declare
  last timestamptz;
begin
  if person is null or person = in_actor or not private.push_wants(person, in_kind) or private.is_blocked_pair(person, in_actor) then return; end if;
  select max(q.sent_at) into last from private.push_queue q where q.user_id = person and q.grp = in_grp;
  insert into private.push_queue (user_id, kind, ref, actor, key, grp, gap, due_at)
  values (person, in_kind, in_ref, in_actor, in_key, in_grp, in_gap,
    case when in_kind = 'hello' then now() else private.push_awake(greatest(now() + wait, last + in_gap)) end)
  on conflict (user_id, key) do nothing;
end $$;

-- Wer Einsätze und Resultate einer Person mitbekommt: Freunde, und wer ihrem
-- öffentlichen Profil folgt. Reine Teamkollegen nicht, das wäre zu viel
create or replace function private.push_audience(person uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select f.user_id from public.friendships f where f.friend_id = person and f.status = 'accepted'
  union
  select f.follower_id from public.follows f join public.profiles p on p.id = f.followed_id
  where f.followed_id = person and p.visibility = 'public'
$$;

-- Wer an einem Spiel antritt: der Kader beider Teams und wer sich gemeldet hat
create or replace function private.match_people(match text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select t.user_id from public.matches m join public.team_members t on t.team_id in (m.home_team_id, m.away_team_id)
  where m.id = match and t.user_id is not null
  union
  select p.user_id from public.match_players p where p.match_id = match and p.status = 'plays'
$$;

-- ---------------------------------------------------------------------------
-- Sofort gemeldet: anfeuern, Resultat, Kommentar, Anfragen, Einladungen

create or replace function private.push_on_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if tg_table_name = 'cheers' then
    -- Zwei Minuten warten: Der Satz dazu kommt oft gleich nach dem Tipp
    perform private.push_add(new.to_id, 'cheer', 'm:' || new.match_id, new.from_id, 'cheer:m:' || new.match_id || ':' || new.from_id, 'cheer:m:' || new.match_id, '2 minutes', '30 minutes');
  elsif tg_table_name = 'contest_cheers' then
    perform private.push_add(c.user_id, 'cheer', 'c:' || c.id, new.user_id, 'cheer:c:' || c.id || ':' || new.user_id, 'cheer:c:' || c.id, '2 minutes', '30 minutes')
    from public.contests c where c.id = new.contest_id;
  elsif tg_table_name = 'contests' then
    if new.result is null or new.deleted_at is not null or (tg_op = 'UPDATE' and old.result is not null) then return null; end if;
    -- Altes nachtragen ist keine Neuigkeit
    if new.day < current_date - 7 then return null; end if;
    perform private.push_add(a, 'result', 'c:' || new.id, new.user_id, 'result:c:' || new.id, 'result', '2 minutes', '1 hour') from private.push_audience(new.user_id) a;
  elsif tg_table_name = 'reports' then
    if new.deleted_at is not null or (tg_op = 'UPDATE' and old.deleted_at is null) then return null; end if;
    if not exists (select 1 from public.matches m where m.id = new.match_id and m.start_at > now() - interval '7 days') then return null; end if;
    perform private.push_add(a, 'result', 'm:' || new.match_id, new.user_id, 'result:m:' || new.match_id || ':' || new.user_id, 'result', '2 minutes', '1 hour') from private.push_audience(new.user_id) a;
  elsif tg_table_name = 'comments' then
    perform private.push_add(p.id, 'comment', new.id::text, new.author_id, 'comment:' || new.id, 'comment:m:' || new.match_id, '10 seconds', '10 minutes')
    from (select r.user_id as id from public.reports r where r.match_id = new.match_id and r.deleted_at is null
          union select k.user_id from public.check_ins k where k.match_id = new.match_id
          union select o.author_id from public.comments o where o.match_id = new.match_id and o.deleted_at is null) p
    join public.friendships f on f.user_id = p.id and f.friend_id = new.author_id and f.status = 'accepted';
  elsif tg_table_name = 'contest_comments' then
    perform private.push_add(p.id, 'comment', new.id::text, new.author_id, 'comment:' || new.id, 'comment:c:' || new.contest_id, '10 seconds', '10 minutes')
    from (select c.user_id as id from public.contests c where c.id = new.contest_id
          union select o.author_id from public.contest_comments o where o.contest_id = new.contest_id and o.deleted_at is null) p
    join public.friendships f on f.user_id = p.id and f.friend_id = new.author_id and f.status = 'accepted';
  elsif tg_table_name = 'friendships' then
    if new.status = 'pending' then
      perform private.push_add(new.friend_id, 'friend', null, new.user_id, 'friend:' || new.user_id, 'friend:' || new.user_id, '10 seconds');
    elsif new.user_id <> me and (tg_op = 'INSERT' or old.status <> 'accepted') then
      -- Wer selbst zugesagt hat, weiss es schon
      perform private.push_add(new.user_id, 'friends', null, new.friend_id, 'friends:' || new.friend_id, 'friends:' || new.friend_id, '10 seconds');
    end if;
  elsif tg_table_name = 'invitations' then
    if new.status = 'open' then
      perform private.push_add(new.to_user_id, 'invite', 'm:' || new.match_id, new.from_user_id, 'invite:' || new.match_id || ':' || new.from_user_id, 'invite:' || new.match_id, '10 seconds');
    end if;
  elsif tg_table_name = 'team_invites' then
    if new.status = 'open' then
      perform private.push_add(new.to_user_id, 'team', 't:' || new.team_id, new.from_user_id, 'team:' || new.team_id || ':' || new.from_user_id, 'team:' || new.team_id, '10 seconds');
    end if;
  end if;
  return null;
exception when others then
  -- Eine Mitteilung darf nie verhindern, dass etwas gespeichert wird
  raise warning 'push %: %', tg_table_name, sqlerrm;
  return null;
end $$;

create or replace trigger push after insert on public.cheers for each row execute function private.push_on_event();
create or replace trigger push after insert on public.contest_cheers for each row execute function private.push_on_event();
create or replace trigger push after insert or update of result on public.contests for each row execute function private.push_on_event();
create or replace trigger push after insert or update of deleted_at on public.reports for each row execute function private.push_on_event();
create or replace trigger push after insert on public.comments for each row execute function private.push_on_event();
create or replace trigger push after insert on public.contest_comments for each row execute function private.push_on_event();
create or replace trigger push after insert or update of status on public.friendships for each row execute function private.push_on_event();
create or replace trigger push after insert on public.invitations for each row execute function private.push_on_event();
create or replace trigger push after insert on public.team_invites for each row execute function private.push_on_event();

-- ---------------------------------------------------------------------------
-- Nach der Uhr: wer heute antritt, und «Wie lief es?»

-- Einsätze ab 9 Uhr am selben Tag. Was vor 9:30 beginnt oder keine Zeit hat,
-- meldet der Vorabend ab 18 Uhr. Wird es erst am Tag selbst angekündigt, dann sofort
create or replace function private.push_plan(at timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
declare
  l timestamp := at at time zone 'Europe/Zurich';
  today date := l::date;
  morning boolean := l::time >= '09:00' and l::time < '21:00';
  evening boolean := l::time >= '18:00' and l::time < '21:00';
begin
  if not exists (select 1 from private.push_devices) then return; end if;

  if morning then
    perform private.push_add(a, 'start', s.ref, s.person, 'start:' || s.ref || ':' || s.person || ':' || s.day, 'start', '0', '30 minutes')
    from (
      select 'c:' || c.id as ref, c.user_id as person, c.day,
        (c.day = today and ((c.start_time >= '09:30' and c.day + c.start_time > l + interval '20 minutes')
          or ((c.created_at at time zone 'Europe/Zurich')::date = today and (c.start_time is null and l::time < '17:00' or c.day + c.start_time > l + interval '20 minutes'))))
        or (evening and c.day = today + 1 and coalesce(c.start_time, '06:00') < '09:30') as fits
      from public.contests c where c.day in (today, today + 1) and c.result is null and c.deleted_at is null
      union all
      select 'm:' || m.id, p, x.t::date,
        (x.t::date = today and x.t::time >= '09:30' and x.t > l + interval '20 minutes') or (evening and x.t::date = today + 1 and x.t::time < '09:30')
      from public.matches m cross join lateral (select m.start_at at time zone 'Europe/Zurich' as t) x cross join lateral private.match_people(m.id) p
      where m.start_at between at and at + interval '40 hours'
    ) s
    cross join lateral private.push_audience(s.person) a
    where s.fits
      -- Wer selbst mitspielt oder schon anfeuert, braucht den Hinweis nicht
      and not (s.ref like 'm:%' and a in (select private.match_people(substr(s.ref, 3))))
      and not exists (select 1 from public.cheers h where 'm:' || h.match_id = s.ref and h.from_id = a and h.to_id = s.person)
      and not exists (select 1 from public.contest_cheers h where 'c:' || h.contest_id = s.ref and h.user_id = a);
  end if;

  -- Vier Stunden nach dem Start, ohne Zeit um 17 Uhr; wie openContest in src/domain/starts.ts
  perform private.push_add(c.user_id, 'ask', 'c:' || c.id, null, 'ask:c:' || c.id || ':' || c.day, 'ask:c:' || c.id)
  from public.contests c
  where c.result is null and c.deleted_at is null and c.day between today - 2 and today
    and (case when c.start_time is null then c.day + time '17:00' else c.day + c.start_time + interval '4 hours' end) between l - interval '1 day' and l;
  perform private.push_add(p, 'ask', 'm:' || m.id, null, 'ask:m:' || m.id, 'ask:m:' || m.id)
  from public.matches m cross join lateral private.match_people(m.id) p
  where m.start_at between at - interval '27 hours' and at - interval '3 hours'
    and not exists (select 1 from public.reports r where r.match_id = m.id and r.user_id = p and r.deleted_at is null);
end $$;

-- ---------------------------------------------------------------------------
-- Versand; nur die Funktion «push» darf das

create or replace function private.push_match(match text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('what', btrim(h.name || ' ' || coalesce(h.label, '')) || ' gegen ' || btrim(a.name || ' ' || coalesce(a.label, '')),
    'at', m.start_at, 'timed', true, 'sport', l.sport, 'over', m.start_at < now(),
    'score', case when m.result_home is not null then m.result_home || ':' || m.result_away end)
  from public.matches m join public.teams h on h.id = m.home_team_id join public.teams a on a.id = m.away_team_id join public.leagues l on l.id = m.league_id
  where m.id = match
$$;

-- Was in die Mitteilung kommt; null, wenn sie nicht mehr stimmt
create or replace function private.push_data(q private.push_queue) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  target text := substr(q.ref, 3);
  own boolean := q.ref like 'c:%';
  data jsonb := '{}';
  c public.contests;
  words text;
begin
  if not private.push_wants(q.user_id, q.kind) or private.is_blocked_pair(q.user_id, q.actor) then return null; end if;
  if q.kind = 'hello' then return data; end if;

  if q.kind = 'comment' then
    select jsonb_build_object('ref', 'm:' || o.match_id, 'body', o.body) into data from public.comments o where o.id::text = q.ref and o.deleted_at is null;
    if data is null then
      select jsonb_build_object('ref', 'c:' || o.contest_id, 'body', o.body) into data
      from public.contest_comments o join public.contests k on k.id = o.contest_id and k.deleted_at is null where o.id::text = q.ref and o.deleted_at is null;
    end if;
    -- Kommentare lesen nur Freunde
    if data is null or not exists (select 1 from public.friendships f where f.user_id = q.user_id and f.friend_id = q.actor and f.status = 'accepted') then return null; end if;
  elsif q.kind = 'friend' then
    if not exists (select 1 from public.friendships f where f.user_id = q.actor and f.friend_id = q.user_id and f.status = 'pending') then return null; end if;
  elsif q.kind = 'friends' then
    if not exists (select 1 from public.friendships f where f.user_id = q.user_id and f.friend_id = q.actor and f.status = 'accepted') then return null; end if;
  elsif q.kind = 'team' then
    select jsonb_build_object('what', btrim(t.name || ' ' || coalesce(t.label, ''))) into data
    from public.team_invites i join public.teams t on t.id = i.team_id
    where i.team_id = target and i.to_user_id = q.user_id and i.from_user_id = q.actor and i.status = 'open';
    if data is null then return null; end if;
  elsif own then
    select * into c from public.contests k where k.id::text = target and k.deleted_at is null;
    if c.id is null then return null; end if;
    data := jsonb_build_object('what', c.event, 'sport', c.sport, 'timed', c.start_time is not null, 'result', c.result,
      'at', (c.day + coalesce(c.start_time, '06:00')) at time zone 'Europe/Zurich');
    if q.kind in ('start', 'ask', 'cheer') and c.result is not null then return null; end if;
    if q.kind = 'start' and (case when c.start_time is null then c.day < (now() at time zone 'Europe/Zurich')::date else (data ->> 'at')::timestamptz < now() end) then return null; end if;
    if q.kind = 'result' and c.result is null then return null; end if;
    if q.kind = 'cheer' then
      select h.body into words from public.contest_cheers h where h.contest_id = c.id and h.user_id = q.actor;
      if not found then return null; end if;
    end if;
  else
    data := private.push_match(target);
    if data is null then return null; end if;
    if q.kind = 'start' and ((data ->> 'over')::boolean or not q.actor in (select private.match_people(target))) then return null; end if;
    if q.kind = 'invite' and ((data ->> 'over')::boolean or not exists (select 1 from public.invitations i where i.match_id = target and i.from_user_id = q.actor and i.to_user_id = q.user_id and i.status = 'open')) then return null; end if;
    if q.kind = 'ask' and (q.user_id not in (select private.match_people(target)) or exists (select 1 from public.reports r where r.match_id = target and r.user_id = q.user_id and r.deleted_at is null)) then return null; end if;
    if q.kind = 'result' then
      select data || jsonb_build_object('score', coalesce(r.result_home || ':' || r.result_away, data ->> 'score')) into data
      from public.reports r where r.match_id = target and r.user_id = q.actor and r.deleted_at is null;
      if data is null then return null; end if;
    end if;
    if q.kind = 'cheer' then
      if data ->> 'score' is not null or not exists (select 1 from public.cheers h where h.match_id = target and h.from_id = q.actor and h.to_id = q.user_id) then return null; end if;
      select w.body into words from public.cheer_words w where w.match_id = target and w.from_id = q.actor and w.to_id = q.user_id;
    end if;
  end if;

  -- Resultate und Einsätze nur, solange die Verbindung besteht
  if q.kind in ('start', 'result') and q.user_id not in (select private.push_audience(q.actor)) then return null; end if;
  return jsonb_strip_nulls(data || jsonb_build_object('ref', coalesce(data ->> 'ref', q.ref), 'body', coalesce(words, data ->> 'body'),
    'who', (select p.name from public.profiles p where p.id = q.actor)));
end $$;

-- Alles Fällige abholen, zusammengefasst. Danach gilt es als verschickt
create or replace function public.push_take() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g record;
  rows_ jsonb;
  ids bigint[];
  out_ jsonb := '[]';
begin
  -- Zwei Läufe gleichzeitig würden doppelt melden
  perform pg_advisory_xact_lock(hashtext('push_take'));
  for g in select q.user_id, q.grp, max(q.gap) as gap from private.push_queue q where q.sent_at is null and q.due_at <= now() group by 1, 2 order by min(q.due_at) limit 200 loop
    with taken as (
      update private.push_queue q set sent_at = now()
      where q.user_id = g.user_id and q.grp = g.grp and q.sent_at is null
        and (q.due_at <= now() or q.created_at < now() - interval '1 minute')
      returning q.*
    ), data as (select t.id, private.push_data(t) as d from taken t)
    select coalesce(jsonb_agg(d order by id) filter (where d is not null), '[]'), array_agg(id) into rows_, ids from data;
    -- Wer gerade erst dazukam, wartet bis nach der Pause
    update private.push_queue q set due_at = greatest(q.due_at, now() + g.gap) where q.user_id = g.user_id and q.grp = g.grp and q.sent_at is null;
    if jsonb_array_length(rows_) > 0 then
      out_ := out_ || jsonb_build_object('ids', to_jsonb(ids), 'kind', (select q.kind from private.push_queue q where q.id = ids[1]), 'tag', g.grp, 'items', rows_,
        'devices', (select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth)) from private.push_devices d where d.user_id = g.user_id));
    end if;
  end loop;
  return out_;
end $$;

-- Rückmeldung: Geräte, die es nicht mehr gibt, und Mitteilungen, die kein Gerät erreichten
create or replace function public.push_report(gone text[], failed bigint[]) returns void
language sql security definer set search_path = '' as $$
  delete from private.push_devices where endpoint = any (gone);
  update private.push_queue set sent_at = null, tries = tries + 1, due_at = private.push_awake(now() + interval '5 minutes') where id = any (failed) and tries < 3;
$$;

-- Schlüsselpaar lesen oder, wenn es noch keines gibt, das mitgegebene ablegen
create or replace function public.push_key_pair(new_public text default null, new_private jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if new_public is not null then
    insert into private.push_keys (public_key, private_key) values (new_public, new_private) on conflict do nothing;
  end if;
  return (select jsonb_build_object('public', k.public_key, 'private', k.private_key) from private.push_keys k);
end $$;

revoke all on function public.push_take(), public.push_report(text[], bigint[]), public.push_key_pair(text, jsonb) from public, anon, authenticated;
grant execute on function public.push_take(), public.push_report(text[], bigint[]), public.push_key_pair(text, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Für die App

-- Öffentlicher Schlüssel zum Anmelden eines Geräts und was abgestellt ist
create or replace function public.my_push() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('key', (select k.public_key from private.push_keys k),
    'off', coalesce((select to_jsonb(o.topics) from private.push_off o where o.user_id = auth.uid()), '[]'))
$$;

create or replace function public.save_push_device(in_endpoint text, in_p256dh text, in_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  fresh boolean;
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  -- Nur die Push-Dienste der Browser, sonst liesse sich unser Server auf fremde Adressen richten
  if in_endpoint !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/' then
    raise exception 'Dieser Browser kann keine Mitteilungen empfangen';
  end if;
  fresh := not exists (select 1 from private.push_devices d where d.endpoint = in_endpoint and d.user_id = me);
  insert into private.push_devices as d (endpoint, user_id, p256dh, auth) values (in_endpoint, me, in_p256dh, in_auth)
  on conflict (endpoint) do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, seen_at = now();
  -- Höchstens zehn Geräte, die ältesten fallen weg
  delete from private.push_devices where endpoint in (select d.endpoint from private.push_devices d where d.user_id = me order by d.seen_at desc offset 10);
  if fresh then perform private.push_add(me, 'hello', null, null, 'hello:' || gen_random_uuid(), 'hello'); end if;
end $$;

create or replace function public.drop_push_device(in_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from private.push_devices where endpoint = in_endpoint and user_id = auth.uid()
$$;

create or replace function public.set_push_off(in_topics text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if not coalesce(in_topics, '{}') <@ array['start', 'result', 'cheer', 'request', 'ask'] then raise exception 'Unbekannte Mitteilung'; end if;
  insert into private.push_off (user_id, topics) values (auth.uid(), coalesce(in_topics, '{}')) on conflict (user_id) do update set topics = excluded.topics;
end $$;

revoke all on function public.my_push(), public.save_push_device(text, text, text), public.drop_push_device(text), public.set_push_off(text[]) from public, anon;
grant execute on function public.my_push(), public.save_push_device(text, text, text), public.drop_push_device(text), public.set_push_off(text[]) to authenticated;

revoke all on function private.is_blocked_pair(uuid, uuid), private.push_awake(timestamptz), private.push_topic(text), private.push_wants(uuid, text),
  private.push_add(uuid, text, text, uuid, text, text, interval, interval), private.push_audience(uuid), private.match_people(text), private.push_on_event(),
  private.push_plan(timestamptz), private.push_match(text), private.push_data(private.push_queue) from public, anon, authenticated;

commit;
