-- Basketball als sechste Sportart. Meldungen «Meine Sportart fehlt» landen in
-- public.feedback mit screen = 'sportart'.

alter table public.leagues drop constraint if exists leagues_sport_check;
alter table public.leagues add constraint leagues_sport_check
  check (sport in ('unihockey', 'fussball', 'handball', 'volleyball', 'eishockey', 'basketball'));

-- Tabelle: Basketball wie bei der FIBA, Sieg 2, Niederlage 1
create or replace view public.league_standings with (security_invoker = true) as
  with games as (
    select m.league_id, private.season_of(m.start_at) as season, l.sport, m.home_team_id as team, m.result_home as gf, m.result_away as ga, m.result_note as note
    from public.matches m join public.leagues l on l.id = m.league_id
    where m.result_home is not null and m.kind = 'league'
    union all
    select m.league_id, private.season_of(m.start_at), l.sport, m.away_team_id, m.result_away, m.result_home, m.result_note
    from public.matches m join public.leagues l on l.id = m.league_id
    where m.result_home is not null and m.kind = 'league'
  )
  select league_id, season, team as team_id, count(*)::int as played,
    count(*) filter (where gf > ga)::int as won,
    count(*) filter (where gf = ga)::int as drawn,
    count(*) filter (where gf < ga)::int as lost,
    sum(gf)::int as goals_for, sum(ga)::int as goals_against,
    sum(case
      when sport in ('unihockey', 'eishockey') then
        case when gf > ga and coalesce(note, '') = '' then 3 when gf > ga then 2 when gf < ga and coalesce(note, '') <> '' then 1 else 0 end
      when sport = 'fussball' then case when gf > ga then 3 when gf = ga then 1 else 0 end
      when sport = 'handball' then case when gf > ga then 2 when gf = ga then 1 else 0 end
      when sport = 'volleyball' then
        case when gf = 3 and ga <= 1 then 3 when gf = 3 then 2 when ga = 3 and gf = 2 then 1 else 0 end
      when sport = 'basketball' then case when gf > ga then 2 else 1 end
      else 0 end)::int as points
  from games group by league_id, season, team;
grant select on public.league_standings to anon, authenticated;
