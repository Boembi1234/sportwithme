-- Orte ohne Standort: ein frei eingetippter Ort («Sportplatz Buchholz») oder
-- «Ort offen». Sie erscheinen nicht auf der Karte, nicht in der Hallensuche
-- und zählen nicht für Hallen und Kantone der Sammlung.
alter table public.venues add column if not exists approx boolean not null default false;

-- Bisher frei eingetippte Orte lagen genau auf einer anderen Halle
update public.venues v
set approx = true
where v.created_by is not null
  and not v.approx
  and exists (select 1 from public.venues o where o.id <> v.id and o.lat = v.lat and o.lng = v.lng and o.created_at < v.created_at);
