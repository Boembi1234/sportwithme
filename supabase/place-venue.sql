-- Hallen auf die Karte setzen: Orte ohne Standort (approx) bekommen ihre
-- Koordinaten einmal, danach stimmen sie für alle. Läuft nach open-teams.sql,
-- lässt sich mehrfach ausführen. Zuerst dieses SQL, dann die App ausliefern.
begin;

-- Derselbe Ort in zwei Schreibweisen («St-Léonard», «St. Léonard») ist eine Halle
create temp table venue_twins on commit drop as
select id, keep from (
  select id, first_value(id) over (
    partition by regexp_replace(lower(name), '[^[:alnum:]]+', ' ', 'g'), lower(trim(city))
    order by created_at, id) as keep
  from public.venues where approx and created_by is not null
) v where id <> keep;
update public.matches m set venue_id = t.keep from venue_twins t where m.venue_id = t.id;
update public.teams x set venue_id = t.keep from venue_twins t where x.venue_id = t.id;
delete from public.venues v using venue_twins t where v.id = t.id;

-- Hallen sind für alle da, darum setzt und korrigiert sie, wer angemeldet ist.
-- Fest hinterlegte Hallen mit Standort bleiben, ebenso Name und Ort.
create or replace function public.place_venue(venue text, at_lat double precision, at_lng double precision, in_canton text, in_city text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if at_lat is null or at_lng is null or at_lat not between 45.8 and 47.9 or at_lng not between 5.9 and 10.6 then
    raise exception 'Der Punkt liegt ausserhalb der Schweiz';
  end if;
  if in_canton is null or in_canton <> all (array['AG','AI','AR','BE','BL','BS','FR','GE','GL','GR','JU','LU','NE','NW','OW','SG','SH','SO','SZ','TG','TI','UR','VD','VS','ZG','ZH']) then
    raise exception 'Kanton unbekannt';
  end if;
  update public.venues v
  set lat = at_lat, lng = at_lng, canton = in_canton, country = null, approx = false,
      city = case when v.city = '' then coalesce(left(trim(in_city), 80), '') else v.city end
  where v.id = venue and (v.approx or v.created_by is not null) and v.name <> 'Ort offen';
  if not found then raise exception 'Diese Halle lässt sich nicht verschieben'; end if;
end $$;
revoke all on function public.place_venue(text, double precision, double precision, text, text) from public, anon;
grant execute on function public.place_venue(text, double precision, double precision, text, text) to authenticated;

commit;
notify pgrst, 'reload schema';
