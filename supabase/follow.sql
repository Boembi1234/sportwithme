-- Vorschläge und Folgen. Läuft nach open-teams.sql und lässt sich mehrfach
-- ausführen. Zuerst dieses SQL, gleich danach die App ausliefern.
begin;

-- ---------------------------------------------------------------------------
-- 1. Folgen geht nur in eine Richtung und nur bei öffentlichem Profil. Wer
--    folgt, sieht Spiele und Resultate wie jemand aus dem Team, aber keine
--    Fotos, Notizen und Check-ins. Die andere Person sieht dafür nichts Neues.

create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followed_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index if not exists follows_followed on public.follows (followed_id);
alter table public.follows enable row level security;
revoke all on public.follows from anon, authenticated;
grant select, delete on public.follows to authenticated;

-- Beide sehen den Eintrag, und beide können ihn löschen: entfolgen oder jemanden als Follower entfernen
drop policy if exists "Eigene Follows sehen" on public.follows;
create policy "Eigene Follows sehen" on public.follows for select to authenticated
  using ((select auth.uid()) in (follower_id, followed_id));
drop policy if exists "Follow beenden" on public.follows;
create policy "Follow beenden" on public.follows for delete to authenticated
  using ((select auth.uid()) in (follower_id, followed_id));

create or replace function public.follow(other uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or other = auth.uid() or private.is_close(other) or private.is_blocked(other)
     or not exists (select 1 from public.profiles where id = other and visibility = 'public') then
    raise exception 'Folgen nicht möglich';
  end if;
  insert into public.follows (follower_id, followed_id) values (auth.uid(), other) on conflict do nothing;
end $$;
revoke all on function public.follow(uuid) from public, anon;
grant execute on function public.follow(uuid) to authenticated;

-- Gilt nur, solange das Profil öffentlich ist
create or replace function private.follows(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.follows f join public.profiles p on p.id = f.followed_id
                 where f.follower_id = auth.uid() and f.followed_id = other and p.visibility = 'public')
$$;
revoke all on function private.follows(uuid) from public, anon;
grant execute on function private.follows(uuid) to authenticated;

drop policy if exists "Crew sieht, wer spielt" on public.match_players;
create policy "Crew sieht, wer spielt" on public.match_players for select to authenticated
  using ((private.in_crew(user_id) or private.follows(user_id)) and not private.is_blocked(user_id));

create or replace function public.crew_reports()
returns table (user_id uuid, match_id text, at timestamptz, stats jsonb, team_id text,
               note text, photo_path text, result_home int, result_away int, result_note text)
language sql stable security definer set search_path = '' as $$
  select r.user_id, r.match_id, r.at, r.stats, r.team_id,
    case when private.is_close(r.user_id) then r.note end,
    case when private.is_close(r.user_id) then r.photo_path end,
    r.result_home, r.result_away, r.result_note
  from public.reports r
  where r.deleted_at is null and (private.in_crew(r.user_id) or private.follows(r.user_id)) and not private.is_blocked(r.user_id)
$$;
revoke all on function public.crew_reports() from public, anon;
grant execute on function public.crew_reports() to authenticated;

-- Eine Freundschaft ersetzt das Folgen, eine Sperre beendet es
create or replace function private.end_follows(a uuid, b uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.follows where (follower_id = a and followed_id = b) or (follower_id = b and followed_id = a)
$$;
revoke all on function private.end_follows(uuid, uuid) from public, anon, authenticated;

create or replace function private.befriend(other uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or other = auth.uid() or private.is_blocked(other) then
    raise exception 'Freundschaft nicht möglich';
  end if;
  insert into public.friendships (user_id, friend_id, status)
  values (auth.uid(), other, 'accepted'), (other, auth.uid(), 'accepted')
  on conflict (user_id, friend_id) do update set status = 'accepted';
  perform private.end_follows(auth.uid(), other);
end $$;
revoke all on function private.befriend(uuid) from public, anon, authenticated;

create or replace function private.after_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships
  where (user_id = new.blocker_id and friend_id = new.blocked_id) or (user_id = new.blocked_id and friend_id = new.blocker_id);
  perform private.end_follows(new.blocker_id, new.blocked_id);
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Vorschläge: Freunde meiner Freunde. Genannt werden nur gemeinsame
--    Freunde, also Personen, die ich ohnehin kenne.

create or replace function public.friend_suggestions()
returns table (id uuid, name text, initials text, avatar_url text, is_public boolean, mutual int, mutual_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.initials, p.avatar_url, p.visibility = 'public', count(*)::int, array_agg(f.user_id)
  from public.friendships mine
  join public.friendships f on f.user_id = mine.friend_id and f.status = 'accepted'
  join public.profiles p on p.id = f.friend_id
  where mine.user_id = auth.uid() and mine.status = 'accepted'
    and p.id <> auth.uid() and not private.in_crew(p.id) and not private.is_blocked(p.id) and not private.follows(p.id)
    and not exists (select 1 from public.friendships x
                    where (x.user_id = auth.uid() and x.friend_id = p.id) or (x.user_id = p.id and x.friend_id = auth.uid()))
  group by p.id
  order by count(*) desc, p.name
  limit 30
$$;
revoke all on function public.friend_suggestions() from public, anon;
grant execute on function public.friend_suggestions() to authenticated;

-- Eine einzelne Person, mit der ich noch nicht verbunden bin
create or replace function public.person_card(other uuid)
returns table (id uuid, name text, initials text, avatar_url text, is_public boolean, mutual int, mutual_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.initials, p.avatar_url, p.visibility = 'public', cardinality(m.ids), m.ids
  from public.profiles p
  cross join lateral (
    select coalesce(array_agg(f.user_id), '{}') as ids
    from public.friendships mine
    join public.friendships f on f.user_id = mine.friend_id and f.friend_id = p.id and f.status = 'accepted'
    where mine.user_id = auth.uid() and mine.status = 'accepted'
  ) m
  where p.id = other and auth.uid() is not null and not private.is_blocked(p.id)
$$;
revoke all on function public.person_card(uuid) from public, anon;
grant execute on function public.person_card(uuid) to authenticated;

commit;
