-- Inhalte: Wortfilter, Meldungen bearbeiten, Gelöschtes aufräumen.
-- Lässt sich mehrfach ausführen.
--
-- Der Filter steht nur in der Datenbank, damit ihn niemand umgeht und neue
-- Wörter ohne neue App-Version gelten. Die App zeigt den Satz aus
-- private.check_words (gleich wie RULE_TEXT in src/domain/rules.ts).

-- ---------------------------------------------------------------------------
-- Wortfilter

create table if not exists private.blocked_words (
  word text primary key,
  -- true: auch mitten in einem Wort; nur für Wörter, die in keinem harmlosen vorkommen
  inside boolean not null default false
);
revoke all on private.blocked_words from public, anon, authenticated;

-- Nur Beleidigungen, Hass und Sexuelles. Mildes («huere guet», «Scheisse») und
-- Wörter, die auch Namen oder Orte sind, bleiben erlaubt.
insert into private.blocked_words (word, inside) values
  ('arschloch', true), ('arschlöcher', true), ('hurensohn', true), ('hurensöhne', true), ('hueresohn', true), ('hueresiech', true),
  ('wichser', true), ('fotze', true), ('schwuchtel', true), ('missgeburt', true), ('judensau', true), ('untermensch', true),
  ('nigger', true), ('nigga', true), ('neger', false), ('kanake', false), ('kanaken', false), ('zigeuner', false), ('spast', false), ('spasti', false), ('mongo', false),
  ('schlampe', false), ('schlampen', false), ('nutte', false), ('nutten', false), ('ficken', false), ('gefickt', false), ('fick dich', false), ('verfickt', true),
  ('heil hitler', false), ('sieg heil', false), ('hitler', false), ('vergasen', false), ('bring dich um', false),
  ('porno', true), ('kinderporn', true), ('vergewaltig', true),
  ('fuck', false), ('fucking', false), ('fucker', false), ('fuckers', false), ('motherfucker', true), ('cunt', false), ('whore', false), ('faggot', true), ('rapist', false), ('kill yourself', false), ('kys', false),
  ('fils de pute', false), ('enculé', false), ('enculer', false), ('salope', false), ('nique ta mère', false), ('sale juif', false), ('sale arabe', false),
  ('vaffanculo', true), ('puttana', false), ('frocio', false), ('figlio di puttana', false)
on conflict (word) do nothing;

-- «Ar$chl0ch» und «Arschlooooch» werden zu «arschloch»: klein, ohne Akzente,
-- Ziffern als Buchstaben, ab drei gleichen Buchstaben nur einer (Doppelte bleiben,
-- sonst träfe es «weniger»), alles andere ein Leerzeichen
create or replace function private.plain(t text) returns text
language sql immutable set search_path = '' as $$
  select trim(regexp_replace(regexp_replace(
    translate(lower(coalesce(t, '')), 'àáâãäåèéêëìíîïòóôõöùúûüçñß013457@$', 'aaaaaaeeeeiiiiooooouuuucnsoieasta' || 's'),
    '[^a-z]+', ' ', 'g'), '(.)\1{2,}', '\1', 'g'))
$$;

create or replace function private.breaks_rules(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.blocked_words b
    where case when b.inside then position(private.plain(b.word) in private.plain(t)) > 0
      else position(' ' || private.plain(b.word) || ' ' in ' ' || private.plain(t) || ' ') > 0 end)
$$;

-- Prüft die Spalten aus den Argumenten, beim Ändern nur, was neu ist
create or replace function private.check_words() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  col text;
  value text;
begin
  -- Namen aus den Kalendern der Verbände schreibt der Server
  if tg_table_name in ('teams', 'leagues', 'venues') and auth.uid() is null then return new; end if;
  foreach col in array tg_argv loop
    value := to_jsonb(new) ->> col;
    continue when value is null or (tg_op = 'UPDATE' and value is not distinct from to_jsonb(old) ->> col);
    if private.breaks_rules(value) then
      raise exception 'Dieser Text verstösst gegen unsere Regeln. Schreib ihn bitte anders.' using errcode = 'SW001';
    end if;
  end loop;
  return new;
end $$;
revoke all on function private.plain(text), private.breaks_rules(text), private.check_words() from public, anon, authenticated;

create or replace trigger words before insert or update on public.profiles for each row execute function private.check_words('name');
create or replace trigger words before insert or update on public.comments for each row execute function private.check_words('body');
create or replace trigger words before insert or update on public.reports for each row execute function private.check_words('note', 'result_note');
create or replace trigger words before insert or update on public.check_ins for each row execute function private.check_words('note');
create or replace trigger words before insert or update on public.meetups for each row execute function private.check_words('note');
create or replace trigger words before insert or update on public.open_spots for each row execute function private.check_words('role', 'note');
create or replace trigger words before insert or update on public.team_members for each row execute function private.check_words('display_name');
create or replace trigger words before insert or update on public.teams for each row execute function private.check_words('name', 'label');
create or replace trigger words before insert or update on public.leagues for each row execute function private.check_words('name');
create or replace trigger words before insert or update on public.venues for each row execute function private.check_words('name', 'city');

-- ---------------------------------------------------------------------------
-- Meldungen, bearbeitet im SQL-Editor von Supabase:
--   select * from private.meldungen;
--   select private.meldung_erledigen('<id>', true);   -- true: Inhalt entfernen

create or replace view private.meldungen as
select f.id, f.created_at as gemeldet_am, f.target_type as art, p.name as von, x.inhalt, x.foto, f.reason as grund
from public.content_flags f
left join lateral (
  select c.author_id as person, c.body as inhalt, null::text as foto from public.comments c where f.target_type = 'comment' and c.id::text = f.target_id
  union all
  select r.user_id, r.note, r.photo_path from public.reports r where f.target_type = 'report' and r.match_id || ':' || r.user_id = f.target_id
  union all
  select k.user_id, k.note, k.photo_path from public.check_ins k where f.target_type = 'check_in' and k.match_id || ':' || k.user_id = f.target_id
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
    elsif f.target_type = 'report' then
      update public.reports set deleted_at = now() where match_id || ':' || user_id = f.target_id;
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

-- ---------------------------------------------------------------------------
-- Datenschutz

-- Ohne Leserecht auf den eigenen Ordner löscht der Speicher das alte Profilbild nicht
drop policy if exists "Eigenes Profilbild sehen" on storage.objects;
create policy "Eigenes Profilbild sehen" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Gelöschte Kommentare und Berichte verschwinden nach 30 Tagen ganz
create or replace function private.clean_up() returns void
language sql security definer set search_path = '' as $$
  delete from public.comments where deleted_at < now() - interval '30 days';
  delete from public.reports where deleted_at < now() - interval '30 days';
$$;
revoke all on function private.clean_up() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('aufraeumen', '41 3 * * *', 'select private.clean_up()');
  end if;
end $$;
