import type { Sport } from './types'
import type { MatchInfo, ReportEntry, World } from './world'

export interface StatDef {
  key: string
  label: string
  /** Kurzform für Tabellenköpfe */
  short: string
  /** Einzahl für Fliesstext, z. B. "1 Tor" */
  one: string
  step: number
  /** Untergrenze, ohne Angabe 0 */
  min?: number
  /** Nur für Torhüter, z. B. Paraden */
  goalie?: boolean
}

/** Persönliche Werte, die ein Spielbericht je Sportart erfasst */
export const REPORT_STATS: Record<Sport, StatDef[]> = {
  unihockey: [
    { key: 'goals', label: 'Tore', short: 'Tore', one: 'Tor', step: 1 },
    { key: 'assists', label: 'Assists', short: 'Assists', one: 'Assist', step: 1 },
    { key: 'penalty', label: 'Strafminuten', short: 'Strafmin.', one: 'Strafminute', step: 2 },
  ],
  fussball: [
    { key: 'goals', label: 'Tore', short: 'Tore', one: 'Tor', step: 1 },
    { key: 'assists', label: 'Assists', short: 'Assists', one: 'Assist', step: 1 },
    { key: 'cards', label: 'Gelbe Karten', short: 'Gelb', one: 'Gelbe Karte', step: 1 },
  ],
  handball: [
    { key: 'goals', label: 'Tore', short: 'Tore', one: 'Tor', step: 1 },
    { key: 'assists', label: 'Assists', short: 'Assists', one: 'Assist', step: 1 },
    { key: 'penalty', label: 'Zeitstrafen', short: 'Strafen', one: 'Zeitstrafe', step: 1 },
  ],
  volleyball: [
    { key: 'points', label: 'Punkte', short: 'Punkte', one: 'Punkt', step: 1 },
    { key: 'aces', label: 'Asse', short: 'Asse', one: 'Ass', step: 1 },
    { key: 'blocks', label: 'Blocks', short: 'Blocks', one: 'Block', step: 1 },
  ],
  eishockey: [
    { key: 'goals', label: 'Tore', short: 'Tore', one: 'Tor', step: 1 },
    { key: 'assists', label: 'Assists', short: 'Assists', one: 'Assist', step: 1 },
    { key: 'penalty', label: 'Strafminuten', short: 'Strafmin.', one: 'Strafminute', step: 2 },
    { key: 'plusminus', label: 'Plus-Minus', short: '+/−', one: 'Plus-Minus', step: 1, min: -20 },
    { key: 'saves', label: 'Paraden (Torhüter)', short: 'Paraden', one: 'Parade', step: 1, goalie: true },
  ],
  basketball: [
    { key: 'points', label: 'Punkte', short: 'Punkte', one: 'Punkt', step: 1 },
    { key: 'rebounds', label: 'Rebounds', short: 'Rebounds', one: 'Rebound', step: 1 },
    { key: 'assists', label: 'Assists', short: 'Assists', one: 'Assist', step: 1 },
  ],
}

const MATCH_LENGTH_MS = 3 * 60 * 60 * 1000
const PENDING_WINDOW_MS = 14 * 24 * 60 * 60 * 1000

/** Drei Stunden nach Anpfiff gilt ein Spiel als vorbei */
export function isOver(info: MatchInfo, at: Date): boolean {
  return info.start.getTime() + MATCH_LENGTH_MS < at.getTime()
}

/** Mein jüngstes eigenes Spiel der letzten 14 Tage, zu dem der Bericht noch fehlt */
export function pendingReport(world: World, at: Date, skipped: Set<string> = new Set()): MatchInfo | null {
  const open = world.matches.filter(
    (i) => i.ownMatch && !i.myReport && !skipped.has(i.match.id) && isOver(i, at) && at.getTime() - i.start.getTime() < PENDING_WINDOW_MS,
  )
  return open[open.length - 1] ?? null
}

export interface PlayerSeason {
  sport: Sport
  games: number
  totals: Record<string, number>
}

/** Summe meiner Spielberichte, getrennt nach Sportart */
export function playerSeasons(world: World): PlayerSeason[] {
  const seasons = new Map<Sport, PlayerSeason>()
  for (const info of world.matches) {
    if (!info.myReport) continue
    const season = seasons.get(info.sport) ?? { sport: info.sport, games: 0, totals: {} }
    season.games += 1
    for (const def of REPORT_STATS[info.sport]) {
      season.totals[def.key] = (season.totals[def.key] ?? 0) + (info.myReport.stats[def.key] ?? 0)
    }
    seasons.set(info.sport, season)
  }
  return [...seasons.values()]
}

/** Skorerpunkte eines Berichts: Tore und Assists, im Volleyball Punkte */
function scorerPoints(stats: Record<string, number>): number {
  return (stats.goals ?? 0) + (stats.assists ?? 0) + (stats.points ?? 0)
}

/** Auszeichnungen für einen Bericht, wie Bestzeiten in einer Lauf-App */
export function reportHighlights(world: World, entry: ReportEntry): string[] {
  const out: string[] = []
  if ((entry.stats.goals ?? 0) >= 3) out.push('Hattrick')
  const own = world.matches.flatMap((i) => i.reports.filter((r) => r.user.id === entry.user.id))
  const best = Math.max(...own.map((r) => scorerPoints(r.stats)))
  const mine = scorerPoints(entry.stats)
  // Nur bei genug Spielen und wenn der Wert allein an der Spitze steht
  if (own.length >= 3 && mine > 0 && mine === best && own.filter((r) => scorerPoints(r.stats) === best).length === 1) {
    out.push('Saisonbestwert')
  }
  return out
}

export type Outcome = 'win' | 'loss' | 'draw'

/** Ausgang aus Sicht eines Teams */
export function outcome(info: MatchInfo, teamId: string): Outcome | null {
  if (!info.result) return null
  const { home, away } = info.result
  if (home === away) return 'draw'
  return home > away === (teamId === info.home.id) ? 'win' : 'loss'
}
