// Baut supabase/setup.sql: Tabellen und Regeln aus supabase/schema.sql plus
// die Stammdaten der Demo (Hallen, Ligen, Teams, Spiele) als Startbestand.
// Spiele liegen wie in der Demo relativ zur Woche, in der das SQL läuft.
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'))
const q = (value) => (value == null ? 'null' : typeof value === 'number' ? String(value) : `'${String(value).replace(/'/g, "''")}'`)
const rows = (list, row) => list.map((item) => `  (${row(item).map(q).join(', ')})`).join(',\n')

const venues = [...read('src/data/mock/venues.json'), ...read('src/data/mock/venues-osm.json')]
const leagues = read('src/data/mock/leagues.json')
const teams = read('src/data/mock/teams.json')
const matches = read('src/data/mock/matches.json')

const sql = `-- Sportwithme: einmal im Supabase SQL Editor ausführen.
-- Erzeugt von scripts/generate-setup.mjs, nicht von Hand ändern.

${readFileSync(new URL('supabase/schema.sql', root), 'utf8')}
-- Startdaten
insert into public.venues (id, name, city, canton, kind, lat, lng, created_by) values
${rows(venues, (v) => [v.id, v.name, v.city, v.canton, v.kind, v.lat, v.lng, null])};

insert into public.leagues (id, sport, name, created_by) values
${rows(leagues, (l) => [l.id, l.sport, l.name, null])};

insert into public.teams (id, name, league_id, venue_id, created_by) values
${rows(teams, (t) => [t.id, t.name, t.leagueId, t.venueId, null])};

-- Spiele relativ zur laufenden Woche (Montag), Anspielzeit in Schweizer Zeit
insert into public.matches (id, league_id, home_team_id, away_team_id, venue_id, start_at, result_home, result_away, result_note, created_by)
select id, league_id, home, away, venue,
  (date_trunc('week', now() at time zone 'Europe/Zurich') + make_interval(days => week * 7 + weekday) + kickoff::time) at time zone 'Europe/Zurich',
  rh, ra, rn, null
from (values
${rows(matches, (m) => [m.id, m.leagueId, m.homeTeamId, m.awayTeamId, m.venueId, m.week, m.weekday, m.time, m.result?.home ?? null, m.result?.away ?? null, m.result?.note ?? null])}
) as m (id, league_id, home, away, venue, week, weekday, kickoff, rh, ra, rn);
`
writeFileSync(new URL('supabase/setup.sql', root), sql.replace(/\(null, null, null\)/g, '(null, null, null)'))
console.log(`supabase/setup.sql: ${venues.length} Hallen, ${leagues.length} Ligen, ${teams.length} Teams, ${matches.length} Spiele`)
