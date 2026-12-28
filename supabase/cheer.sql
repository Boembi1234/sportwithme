-- «Ankündigen und anfeuern»: Ein Wettkampf darf ohne Resultat in der Zukunft
-- liegen, und Freunde feuern vor dem Start an, mit oder ohne Satz. Läuft nach
-- contests.sql und lässt sich mehrfach ausführen. Zuerst dieses SQL, gleich
-- danach die App ausliefern; die alte App läuft damit weiter.
--
-- Wer sieht was: Eine Ankündigung sehen dieselben wie ein Resultat (Freunde,
-- Teamkollegen, wer folgt). Den Satz beim Anfeuern lesen nur Freunde.
begin;

alter table public.contests add column if not exists start_time time;
alter table public.contests alter column result drop not null;

create table if not exists public.contest_cheers (
  id uuid not null default gen_random_uuid() unique,
  contest_id uuid not null references public.contests (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text check (char_length(body) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (contest_id, user_id)
);
create index if not exists contest_cheers_user on public.contest_cheers (user_id);

-- Satz zu einem «Hopp!» an einem Spiel. Eigene Tabelle, weil public.cheers für
-- alle im Team lesbar ist, der Satz aber nur unter Freunden
create table if not exists public.cheer_words (
  id uuid not null default gen_random_uuid() unique,
  match_id text not null,
  from_id uuid not null,
  to_id uuid not null,
  body text not null check (char_length(body) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (match_id, from_id, to_id),
  foreign key (match_id, from_id, to_id) references public.cheers (match_id, from_id, to_id) on delete cascade
);
create index if not exists cheer_words_to on public.cheer_words (to_id);
create index if not exists cheer_words_from on public.cheer_words (from_id);

alter table public.contest_cheers enable row level security;
alter table public.cheer_words enable row level security;
revoke all on public.contest_cheers, public.cheer_words from public, anon, authenticated;

create or replace trigger words before insert or update on public.contest_cheers for each row execute function private.check_words('body');
create or replace trigger words before insert or update on public.cheer_words for each row execute function private.check_words('body');

-- ---------------------------------------------------------------------------
-- Lesen. Neue Spalten gehen nur mit Löschen und neu Anlegen

drop function if exists public.crew_contests();
create function public.crew_contests()
returns table (id uuid, user_id uuid, sport text, event text, day date, at timestamptz, result text,
               note text, photo_path text, companions uuid[], applause uuid[], comments jsonb,
               start_time text, cheers jsonb)
language sql stable security definer set search_path = '' as $$
  select a.id, a.user_id, a.sport, a.event, a.day, a.created_at, a.result,
    case when s.close then a.note end,
    case when s.close then a.photo_path end,
    case when s.close then coalesce((select array_agg(c.user_id) from public.contest_companions c
      where c.contest_id = a.id and not private.is_blocked(c.user_id)), '{}') else '{}' end,
    -- Am eigenen Eintrag sieht man jeden Applaus, sonst nur den von Leuten, die man kennt
    coalesce((select array_agg(p.user_id) from public.contest_applause p
      where p.contest_id = a.id and not private.is_blocked(p.user_id)
        and (a.user_id = auth.uid() or private.in_crew(p.user_id))), '{}'),
    case when s.close then coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'user_id', c.author_id, 'body', c.body, 'at', c.created_at) order by c.created_at)
      from public.contest_comments c
      where c.contest_id = a.id and c.deleted_at is null and private.is_close(c.author_id) and not private.is_blocked(c.author_id)), '[]') else '[]' end,
    to_char(a.start_time, 'HH24:MI'),
    -- Wer anfeuert: am eigenen Wettkampf alle, sonst nur Leute, die man kennt. Den Satz lesen nur Freunde
    coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'user_id', h.user_id,
        'body', case when s.close and private.is_close(h.user_id) then h.body end) order by h.created_at)
      from public.contest_cheers h
      where h.contest_id = a.id and not private.is_blocked(h.user_id)
        and (a.user_id = auth.uid() or private.in_crew(h.user_id))), '[]')
  from public.contests a
  cross join lateral (select private.is_close(a.user_id) as close) s
  where a.deleted_at is null and not private.is_blocked(a.user_id)
    and (a.user_id = auth.uid() or a.created_at > now() - interval '1 year')
    and (s.close or private.in_crew(a.user_id) or private.follows(a.user_id))
  order by a.user_id = auth.uid() desc, a.created_at desc
  limit 1000
$$;
revoke all on function public.crew_contests() from public, anon;
grant execute on function public.crew_contests() to authenticated;

create or replace function public.cheer_lines()
returns table (id uuid, match_id text, from_id uuid, to_id uuid, body text)
language sql stable security definer set search_path = '' as $$
  select w.id, w.match_id, w.from_id, w.to_id, w.body
  from public.cheer_words w
  where not private.is_blocked(w.from_id) and private.is_close(w.from_id) and private.is_close(w.to_id)
    and w.created_at > now() - interval '60 days'
$$;
revoke all on function public.cheer_lines() from public, anon;
grant execute on function public.cheer_lines() to authenticated;

-- ---------------------------------------------------------------------------
-- Schreiben

-- Ankündigen (ohne Resultat), Resultat eintragen oder ändern
drop function if exists public.save_contest(uuid, text, text, date, text, text, text, uuid[]);
create or replace function public.save_contest(
  contest uuid, in_sport text, in_event text, in_day date, in_result text default null, in_note text default null,
  in_photo text default null, in_with uuid[] default '{}', in_time time default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  outcome text := nullif(btrim(in_result), '');
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  -- Ein Tag Spielraum, weil der Tag in der Zeitzone der Person gilt
  if outcome is not null and in_day > current_date + 1 then raise exception 'Der Tag liegt in der Zukunft'; end if;
  if outcome is null and in_day < current_date - 1 then raise exception 'Das Resultat fehlt'; end if;
  if in_day > current_date + 400 then raise exception 'Der Tag liegt zu weit in der Zukunft'; end if;
  if in_photo is not null and in_photo not like me || '/%' then raise exception 'Foto gehört nicht zum Konto'; end if;
  insert into public.contests as a (id, user_id, sport, event, day, start_time, result, note, photo_path)
  values (contest, me, btrim(in_sport), btrim(in_event), in_day, in_time, outcome, nullif(btrim(in_note), ''), in_photo)
  on conflict (id) do update set sport = excluded.sport, event = excluded.event, day = excluded.day, start_time = excluded.start_time,
    result = excluded.result, note = excluded.note, photo_path = excluded.photo_path,
    -- Mit dem Resultat wird aus der Ankündigung ein neuer Beitrag, zuoberst im Feed
    created_at = case when a.result is null and excluded.result is not null then now() else a.created_at end
  where a.user_id = me and a.deleted_at is null;
  if not found then raise exception 'Eintrag nicht gefunden'; end if;
  -- Als Begleitung gelten nur Freunde
  delete from public.contest_companions c where c.contest_id = contest and c.user_id <> all (coalesce(in_with, '{}'));
  insert into public.contest_companions (contest_id, user_id)
  select contest, f.friend_id from public.friendships f
  where f.user_id = me and f.status = 'accepted' and f.friend_id = any (in_with) and not private.is_blocked(f.friend_id)
  on conflict do nothing;
end $$;
revoke all on function public.save_contest(uuid, text, text, date, text, text, text, uuid[], time) from public, anon;
grant execute on function public.save_contest(uuid, text, text, date, text, text, text, uuid[], time) to authenticated;

-- Vor dem Start anfeuern. Wer nicht befreundet ist, feuert ohne Satz an
create or replace function public.cheer_contest(contest uuid, cheer boolean, in_body text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if not cheer then
    delete from public.contest_cheers where contest_id = contest and user_id = me;
    return;
  end if;
  if me is null or not private.sees_contest(contest, false)
    or not exists (select 1 from public.contests a where a.id = contest and a.user_id <> me and a.result is null and a.day >= current_date - 1)
  then raise exception 'Eintrag nicht gefunden'; end if;
  insert into public.contest_cheers (contest_id, user_id, body)
  values (contest, me, case when private.sees_contest(contest, true) then nullif(btrim(in_body), '') end)
  on conflict (contest_id, user_id) do update set body = excluded.body;
end $$;
revoke all on function public.cheer_contest(uuid, boolean, text) from public, anon;
grant execute on function public.cheer_contest(uuid, boolean, text) to authenticated;

-- «Hopp!» an einem Spiel, mit oder ohne Satz
create or replace function public.cheer_player(in_match text, in_to uuid, cheer boolean, in_body text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  line text := nullif(btrim(in_body), '');
begin
  if not cheer then
    delete from public.cheers where match_id = in_match and from_id = me and to_id = in_to;
    return;
  end if;
  if me is null or in_to = me or private.is_blocked(in_to) or not (private.in_crew(in_to) or private.follows(in_to))
  then raise exception 'Person nicht gefunden'; end if;
  insert into public.cheers (match_id, from_id, to_id) values (in_match, me, in_to) on conflict do nothing;
  if line is null or not private.is_close(in_to) then
    delete from public.cheer_words where match_id = in_match and from_id = me and to_id = in_to;
  else
    insert into public.cheer_words (match_id, from_id, to_id, body) values (in_match, me, in_to, line)
    on conflict (match_id, from_id, to_id) do update set body = excluded.body;
  end if;
end $$;
revoke all on function public.cheer_player(text, uuid, boolean, text) from public, anon;
grant execute on function public.cheer_player(text, uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Melden und Aufräumen: wie in contests.sql, dazu die Sätze beim Anfeuern
-- (laufen als «comment»). Beim Entfernen bleibt das Anfeuern ohne Satz stehen

create or replace view private.meldungen as
select f.id, f.created_at as gemeldet_am, f.target_type as art, p.name as von, x.inhalt, x.foto, f.reason as grund
from public.content_flags f
left join lateral (
  select c.author_id as person, c.body as inhalt, null::text as foto from public.comments c where f.target_type = 'comment' and c.id::text = f.target_id
  union all
  select c.author_id, c.body, null from public.contest_comments c where f.target_type = 'comment' and c.id::text = f.target_id
  union all
  select h.user_id, h.body, null from public.contest_cheers h where f.target_type = 'comment' and h.id::text = f.target_id
  union all
  select w.from_id, w.body, null from public.cheer_words w where f.target_type = 'comment' and w.id::text = f.target_id
  union all
  select r.user_id, r.note, r.photo_path from public.reports r where f.target_type = 'report' and r.match_id || ':' || r.user_id = f.target_id
  union all
  select k.user_id, k.note, k.photo_path from public.check_ins k where f.target_type = 'check_in' and k.match_id || ':' || k.user_id = f.target_id
  union all
  select a.user_id, concat_ws(', ', a.sport, a.event, a.result, a.note), a.photo_path from public.contests a where f.target_type = 'contest' and a.id::text = f.target_id
  union all
  select u.id, u.name, u.avatar_url from public.profiles u where f.target_type = 'profile' and u.id::text = f.target_id
) x on true
left join public.profiles p on p.id = x.person
where f.resolved_at is null
order by f.created_at;

create or replace function private.meldung_erledigen(meldung uuid, entfernen boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  f public.content_flags;
begin
  select * into f from public.content_flags where id = meldung;
  if not found then return 'Meldung nicht gefunden'; end if;
  if entfernen then
    if f.target_type = 'comment' then
      update public.comments set deleted_at = now() where id::text = f.target_id;
      update public.contest_comments set deleted_at = now() where id::text = f.target_id;
      update public.contest_cheers set body = null where id::text = f.target_id;
      delete from public.cheer_words where id::text = f.target_id;
    elsif f.target_type = 'report' then
      update public.reports set deleted_at = now() where match_id || ':' || user_id = f.target_id;
    elsif f.target_type = 'contest' then
      update public.contests set deleted_at = now() where id::text = f.target_id;
    elsif f.target_type = 'check_in' then
      update public.check_ins set note = null, photo_path = null where match_id || ':' || user_id = f.target_id;
    else
      -- Name und Freundschaften bleiben; ein Konto ganz löschen geht unter Authentication
      update public.profiles set avatar_url = null where id::text = f.target_id;
    end if;
  end if;
  update public.content_flags set resolved_at = now()
  where target_type = f.target_type and target_id = f.target_id and resolved_at is null;
  return case when entfernen then 'Entfernt' else 'Bleibt stehen' end;
end $$;
revoke all on private.meldungen from public, anon, authenticated;
revoke all on function private.meldung_erledigen(uuid, boolean) from public, anon, authenticated;

create or replace function private.clean_up() returns void
language sql security definer set search_path = '' as $$
  delete from public.comments where deleted_at < now() - interval '30 days';
  delete from public.reports where deleted_at < now() - interval '30 days';
  delete from public.contest_comments where deleted_at < now() - interval '30 days';
  delete from public.contests where deleted_at < now() - interval '30 days';
  -- Angekündigt, aber nie ein Resultat
  delete from public.contests where result is null and day < current_date - 60;
$$;
revoke all on function private.clean_up() from public, anon, authenticated;

commit;
