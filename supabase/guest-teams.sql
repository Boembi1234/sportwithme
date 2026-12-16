-- Gast-Teams: einmalig erfasst, z. B. ein Plauschspiel beim Team eines Freundes
-- oder ein Firmenliga-Match. Zählt für Profil und Feed, erscheint aber nicht
-- unter «Meine Teams».
alter table public.teams add column if not exists guest boolean not null default false;
