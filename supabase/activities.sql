-- «Training oder Wettkampf»: eigene Einträge in jeder Sportart, ohne Team und
-- ohne Gegner. Läuft nach moderation.sql und follow.sql und lässt sich mehrfach
-- ausführen. Zuerst dieses SQL, gleich danach die App ausliefern.
--
-- Die Tabellen sind für die App gesperrt. Gelesen und geschrieben wird nur über
-- die Funktionen unten, damit an einer Stelle steht, wer was sieht:
--   Freunde: alles.
--   Teamkollegen und wer nur folgt: Sportart, Tag und Resultat, und das nur bei
--   Einträgen mit Resultat. Kein Foto, kein Text, kein Ort, keine Begleitung.
begin;

create table if not exists public.activities (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Freier Text: Jede Sportart geht, auch eine, die die App nicht kennt
  sport text not null check (char_length(sport) between 2 and 40),
  kind text not null check (kind in ('training', 'competition')),
  day date not null check (day >= date '1950-01-01'),
  result text check (char_length(result) between 1 and 60),
  note text check (char_length(note) between 1 and 140),
  photo_path text,
  place text check (char_length(place) between 1 and 60),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint activities_content check (result is not null or note is not null or photo_path is not null)
);
create index if not exists activities_user on public.activities (user_id, created_at desc);

create table if not exists public.activity_companions (
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (activity_id, user_id)
);
create index if not exists activity_companions_user on public.activity_companions (user_id);

create table if not exists public.activity_applause (
  activity_id uuid not null references public.activities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (activity_id, user_id)
);
create index if not exists activity_applause_user on public.activity_applause (user_id);

create table if not exists public.activity_comments (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.activities (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists activity_comments_activity on public.activity_comments (activity_id, created_at);
create index if not exists activity_comments_author on public.activity_comments (author_id);

alter table public.activities enable row level security;
alter table public.activity_companions enable row level security;
alter table public.activity_applause enable row level security;
alter table public.activity_comments enable row level security;
revoke all on public.activities, public.activity_companions, public.activity_applause, public.activity_comments from public, anon, authenticated;

create or replace trigger words before insert or update on public.activities for each row execute function private.check_words('sport', 'result', 'note', 'place');
create or replace trigger words before insert or update on public.activity_comments for each row execute function private.check_words('body');

-- ---------------------------------------------------------------------------
-- Lesen: Einträge mit Applaus und Kommentaren in einem Zug. Von anderen ein
-- Jahr zurück, die eigenen alle.

create or replace function public.crew_activities()
returns table (id uuid, user_id uuid, sport text, kind text, day date, at timestamptz, result text,
               note text, photo_path text, place text, companions uuid[], applause uuid[], comments jsonb)
language sql stable security definer set search_path = '' as $$
  select a.id, a.user_id, a.sport, a.kind, a.day, a.created_at, a.result,
    case when s.close then a.note end,
    case when s.close then a.photo_path end,
    case when s.close then a.place end,
    case when s.close then coalesce((select array_agg(c.user_id) from public.activity_companions c
      where c.activity_id = a.id and not private.is_blocked(c.user_id)), '{}') else '{}' end,
    -- Am eigenen Eintrag sieht man jeden Applaus, sonst nur den von Leuten, die man kennt
    coalesce((select array_agg(p.user_id) from public.activity_applause p
      where p.activity_id = a.id and not private.is_blocked(p.user_id)
        and (a.user_id = auth.uid() or private.in_crew(p.user_id))), '{}'),
    case when s.close then coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'user_id', c.author_id, 'body', c.body, 'at', c.created_at) order by c.created_at)
      from public.activity_comments c
      where c.activity_id = a.id and c.deleted_at is null and private.is_close(c.author_id) and not private.is_blocked(c.author_id)), '[]') else '[]' end
  from public.activities a
  cross join lateral (select private.is_close(a.user_id) as close) s
  where a.deleted_at is null and not private.is_blocked(a.user_id)
    and (a.user_id = auth.uid() or a.created_at > now() - interval '1 year')
    and (s.close or (a.result is not null and (private.in_crew(a.user_id) or private.follows(a.user_id))))
  order by a.user_id = auth.uid() desc, a.created_at desc
  limit 1000
$$;
revoke all on function public.crew_activities() from public, anon;
grant execute on function public.crew_activities() to authenticated;

-- Eintrag, den ich sehe; mit `near` nur, wenn wir befreundet sind
create or replace function private.sees_activity(activity uuid, near boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.activities a
    where a.id = activity and a.deleted_at is null and not private.is_blocked(a.user_id)
      and (private.is_close(a.user_id)
        or (not near and a.result is not null and (private.in_crew(a.user_id) or private.follows(a.user_id)))))
$$;
revoke all on function private.sees_activity(uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Schreiben

-- Neu anlegen oder den eigenen Eintrag ändern
create or replace function public.save_activity(
  activity uuid, in_sport text, in_kind text, in_day date, in_result text default null, in_note text default null,
  in_photo text default null, in_place text default null, in_with uuid[] default '{}'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Nicht angemeldet'; end if;
  -- Ein Tag Spielraum, weil der Tag in der Zeitzone der Person gilt
  if in_day > current_date + 1 then raise exception 'Der Tag liegt in der Zukunft'; end if;
  if in_photo is not null and in_photo not like me || '/%' then raise exception 'Foto gehört nicht zum Konto'; end if;
  insert into public.activities as a (id, user_id, sport, kind, day, result, note, photo_path, place)
  values (activity, me, btrim(in_sport), in_kind, in_day, nullif(btrim(in_result), ''), nullif(btrim(in_note), ''), in_photo, nullif(btrim(in_place), ''))
  on conflict (id) do update set sport = excluded.sport, kind = excluded.kind, day = excluded.day, result = excluded.result,
    note = excluded.note, photo_path = excluded.photo_path, place = excluded.place
  where a.user_id = me and a.deleted_at is null;
  if not found then raise exception 'Eintrag nicht gefunden'; end if;
  -- Als Begleitung gelten nur Freunde
  delete from public.activity_companions c where c.activity_id = activity and c.user_id <> all (coalesce(in_with, '{}'));
  insert into public.activity_companions (activity_id, user_id)
  select activity, f.friend_id from public.friendships f
  where f.user_id = me and f.status = 'accepted' and f.friend_id = any (in_with) and not private.is_blocked(f.friend_id)
  on conflict do nothing;
end $$;
revoke all on function public.save_activity(uuid, text, text, date, text, text, text, text, uuid[]) from public, anon;
grant execute on function public.save_activity(uuid, text, text, date, text, text, text, text, uuid[]) to authenticated;

create or replace function public.delete_activity(activity uuid) returns void
language sql security definer set search_path = '' as $$
  update public.activities set deleted_at = now() where id = activity and user_id = auth.uid() and deleted_at is null
$$;
revoke all on function public.delete_activity(uuid) from public, anon;
grant execute on function public.delete_activity(uuid) to authenticated;

-- Wer als Begleitung genannt ist, kann sich selbst entfernen
create or replace function public.leave_activity(activity uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.activity_companions where activity_id = activity and user_id = auth.uid()
$$;
revoke all on function public.leave_activity(uuid) from public, anon;
grant execute on function public.leave_activity(uuid) to authenticated;

create or replace function public.applaud_activity(activity uuid, applaud boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not applaud then
    delete from public.activity_applause where activity_id = activity and user_id = auth.uid();
    return;
  end if;
  if auth.uid() is null or not private.sees_activity(activity, false) then raise exception 'Eintrag nicht gefunden'; end if;
  insert into public.activity_applause (activity_id, user_id) values (activity, auth.uid()) on conflict do nothing;
end $$;
revoke all on function public.applaud_activity(uuid, boolean) from public, anon;
grant execute on function public.applaud_activity(uuid, boolean) to authenticated;

create or replace function public.comment_activity(activity uuid, in_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.sees_activity(activity, true) then raise exception 'Eintrag nicht gefunden'; end if;
  insert into public.activity_comments (activity_id, author_id, body) values (activity, auth.uid(), btrim(in_body));
end $$;
revoke all on function public.comment_activity(uuid, text) from public, anon;
grant execute on function public.comment_activity(uuid, text) to authenticated;

create or replace function public.delete_activity_comment(comment uuid) returns void
language sql security definer set search_path = '' as $$
  update public.activity_comments set deleted_at = now() where id = comment and author_id = auth.uid() and deleted_at is null
$$;
revoke all on function public.delete_activity_comment(uuid) from public, anon;
grant execute on function public.delete_activity_comment(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Melden und Aufräumen: wie in moderation.sql, dazu die neuen Einträge.
-- Kommentare an Einträgen laufen als «comment», die Kennung ist überall eindeutig.

alter table public.content_flags drop constraint if exists content_flags_target_type_check;
alter table public.content_flags add constraint content_flags_target_type_check
  check (target_type in ('report', 'check_in', 'comment', 'profile', 'activity'));

create or replace view private.meldungen as
select f.id, f.created_at as gemeldet_am, f.target_type as art, p.name as von, x.inhalt, x.foto, f.reason as grund
from public.content_flags f
left join lateral (
  select c.author_id as person, c.body as inhalt, null::text as foto from public.comments c where f.target_type = 'comment' and c.id::text = f.target_id
  union all
  select c.author_id, c.body, null from public.activity_comments c where f.target_type = 'comment' and c.id::text = f.target_id
  union all
  select r.user_id, r.note, r.photo_path from public.reports r where f.target_type = 'report' and r.match_id || ':' || r.user_id = f.target_id
  union all
  select k.user_id, k.note, k.photo_path from public.check_ins k where f.target_type = 'check_in' and k.match_id || ':' || k.user_id = f.target_id
  union all
  select a.user_id, concat_ws(', ', a.sport, a.result, a.note, a.place), a.photo_path from public.activities a where f.target_type = 'activity' and a.id::text = f.target_id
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
      update public.activity_comments set deleted_at = now() where id::text = f.target_id;
    elsif f.target_type = 'report' then
      update public.reports set deleted_at = now() where match_id || ':' || user_id = f.target_id;
    elsif f.target_type = 'activity' then
      update public.activities set deleted_at = now() where id::text = f.target_id;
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
  delete from public.activity_comments where deleted_at < now() - interval '30 days';
  delete from public.activities where deleted_at < now() - interval '30 days';
$$;
revoke all on function private.clean_up() from public, anon, authenticated;

commit;
