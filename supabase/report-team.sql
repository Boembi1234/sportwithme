-- Ein Spielbericht merkt sich, für welches Team er geschrieben wurde. Vorher
-- ergab sich das aus der Mitgliedschaft: Wer ein Team verliess, sah seine
-- alten Auswärtsspiele beim Gegner gezählt.
alter table public.reports add column if not exists team_id text references public.teams(id) on delete set null;

-- Bestehende Berichte: Auswärtsteam, wenn die Person nur dort Mitglied ist, sonst Heimteam
update public.reports r
set team_id = case
  when exists (select 1 from public.team_members t where t.user_id = r.user_id and t.team_id = m.away_team_id)
   and not exists (select 1 from public.team_members t where t.user_id = r.user_id and t.team_id = m.home_team_id)
  then m.away_team_id else m.home_team_id end
from public.matches m
where m.id = r.match_id and r.team_id is null;
