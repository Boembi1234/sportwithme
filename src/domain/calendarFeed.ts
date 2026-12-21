import { toIcs, type IcsEvent } from './icsExport.ts'
import { SPORT_LABEL, type Sport } from './types.ts'

/** Eine Zeile aus der Datenbank-Funktion calendar_feed */
export interface FeedRow {
  match_id: string
  start_at: string
  home: string
  away: string
  venue: string | null
  city: string | null
  approx: boolean
  sport: Sport
  league: string
  role: 'play' | 'watch'
}

/** Ein Spiel dauert im Kalender zwei Stunden, wie beim Speichern einzelner Spiele */
const LENGTH_MS = 2 * 3_600_000

/** Geheimer Teil des Abo-Links: nur eine UUID, sonst nichts */
export function feedToken(path: string): string | null {
  const m = /^\/kalender\/abo\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\.ics)?$/i.exec(path)
  return m ? m[1].toLowerCase() : null
}

export function feedEvents(rows: FeedRow[], origin: string): IcsEvent[] {
  return rows.map((r) => {
    const start = new Date(r.start_at)
    const sport = SPORT_LABEL[r.sport] ?? r.sport
    const league = r.league.toLowerCase().includes(sport.toLowerCase()) ? r.league : `${sport}, ${r.league}`
    return {
      uid: `${r.match_id}@sportwithme`,
      start,
      end: new Date(start.getTime() + LENGTH_MS),
      title: `${r.role === 'play' ? 'Ich spiele' : 'Ich schaue zu'}: ${r.home} gegen ${r.away}`,
      location: r.venue && r.venue !== 'Ort offen' ? [r.venue, r.city].filter(Boolean).join(', ') : undefined,
      description: `${league}.`,
      url: `${origin}/spiel/${encodeURIComponent(r.match_id)}`,
    }
  })
}

export function feedCalendar(rows: FeedRow[], origin: string, stamp: Date): string {
  return toIcs(feedEvents(rows, origin), stamp, true)
}
