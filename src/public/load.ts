import { supabase } from '../data/supabase'
import type { Sport, Venue } from '../domain/types'

/** Was eine geteilte Spielseite ohne Konto zeigen darf: Stammdaten und Anzahlen */
export interface PublicMatch {
  id: string
  start: Date
  home: string
  away: string
  result: { home: number; away: number; note?: string } | null
  venue: Venue
  league: string
  sport: Sport
  going: number
  checkedIn: number
}

/** Liest ein Spiel als Gast. `null`, wenn es das Spiel nicht gibt, etwa bei Demo-Spielen */
export async function loadPublicMatch(id: string): Promise<PublicMatch | null> {
  const { data: m } = await supabase
    .from('matches')
    .select('id, league_id, home_team_id, away_team_id, venue_id, start_at, result_home, result_away, result_note')
    .eq('id', id)
    .maybeSingle()
  if (!m) return null
  const [teams, venue, league, crowd] = await Promise.all([
    supabase.from('teams').select('id, name, label').in('id', [m.home_team_id, m.away_team_id]),
    supabase.from('venues').select('id, name, city, canton, country, kind, lat, lng, approx').eq('id', m.venue_id).maybeSingle(),
    supabase.from('leagues').select('name, sport').eq('id', m.league_id).maybeSingle(),
    supabase.rpc('match_crowd', { match: id }),
  ])
  const name = (teamId: string) => {
    const t = teams.data?.find((x) => x.id === teamId)
    return t ? [t.name, t.label].filter(Boolean).join(' ') : 'Unbekannt'
  }
  if (!venue.data || !league.data) return null
  const counts = (crowd.data as { going: number; checked_in: number }[] | null)?.[0]
  return {
    id: m.id,
    start: new Date(m.start_at),
    home: name(m.home_team_id),
    away: name(m.away_team_id),
    result: m.result_home != null && m.result_away != null ? { home: m.result_home, away: m.result_away, note: m.result_note ?? undefined } : null,
    venue: venue.data as Venue,
    league: league.data.name,
    sport: league.data.sport as Sport,
    going: counts?.going ?? 0,
    checkedIn: counts?.checked_in ?? 0,
  }
}
