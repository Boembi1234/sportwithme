import type { Badge } from './badges'
import { outcome, REPORT_STATS, type Outcome } from './reports'
import { leagueName, SPORT_LABEL, type MatchKind, type Sport, type Team } from './types'
import type { MatchInfo, ReportEntry, World } from './world'

/** Ein eigenes Spiel aus Sicht der Person, die den Bericht geschrieben hat */
export interface PlayedGame {
  info: MatchInfo
  entry: ReportEntry
  team: Team
  opponent: Team
  outcome: Outcome | null
}

/** Alle Spielberichte einer Person, neueste zuerst */
export function playedGames(world: World, userId: string): PlayedGame[] {
  return world.matches
    .flatMap((info) =>
      info.reports
        .filter((r) => r.user.id === userId)
        .map((entry) => ({
          info,
          entry,
          team: entry.team,
          opponent: entry.team.id === info.home.id ? info.away : info.home,
          outcome: outcome(info, entry.team.id),
        })),
    )
    .sort((a, b) => b.info.start.getTime() - a.info.start.getTime())
}

/** Bilanz und Werte einer Person in einem Team */
export interface TeamRecord {
  team: Team
  sport: Sport
  league: string
  games: number
  won: number
  drawn: number
  lost: number
  totals: Record<string, number>
}

export function teamRecords(world: World, userId: string): TeamRecord[] {
  const user = userId === world.me.id ? world.me : world.friends.find((u) => u.id === userId)
  const records = new Map<string, TeamRecord>()
  const start = (team: Team): TeamRecord => {
    const league = world.leagues.find((l) => l.id === team.leagueId)
    return { team, sport: league?.sport ?? 'unihockey', league: leagueName(league), games: 0, won: 0, drawn: 0, lost: 0, totals: {} }
  }
  // Teams ohne Bericht erscheinen trotzdem, mit leerer Bilanz
  for (const id of user?.teamIds ?? []) {
    const team = world.teams.find((t) => t.id === id)
    if (team) records.set(team.id, start(team))
  }
  for (const game of playedGames(world, userId)) {
    const record = records.get(game.team.id) ?? start(game.team)
    record.games += 1
    if (game.outcome === 'win') record.won += 1
    if (game.outcome === 'draw') record.drawn += 1
    if (game.outcome === 'loss') record.lost += 1
    for (const def of REPORT_STATS[record.sport]) record.totals[def.key] = (record.totals[def.key] ?? 0) + (game.entry.stats[def.key] ?? 0)
    records.set(game.team.id, record)
  }
  return [...records.values()]
}

/** Name der Sammelzeile für Spiele ohne festes Team */
export const SINGLE_GAMES = 'Einzelne Spiele'

/**
 * Was auf der Spielerkarte steht: die festen Teams einzeln, dazu eine
 * Sammelzeile für einzelne Spiele (Plauschspiel, Firmenliga, Aushilfe).
 * Ein Team, das die Person verlassen hat, steht nicht mehr auf der Karte;
 * die Spiele dafür bleiben im Verlauf und in den Saisonwerten.
 */
export function cardRecords(world: World, userId: string): { teams: TeamRecord[]; single: { games: number; won: number } } {
  const user = userId === world.me.id ? world.me : world.friends.find((u) => u.id === userId)
  const member = new Set(user?.teamIds ?? [])
  const all = teamRecords(world, userId)
  const guests = all.filter((r) => r.team.guest)
  return {
    teams: all.filter((r) => !r.team.guest && member.has(r.team.id)),
    single: { games: guests.reduce((n, r) => n + r.games, 0), won: guests.reduce((n, r) => n + r.won, 0) },
  }
}

/** Werte eines Berichts als kurze Zeile: «2 Tore, 1 Assist» */
export function statLine(sport: Sport, stats: Record<string, number>): string {
  return REPORT_STATS[sport]
    .filter((def) => (stats[def.key] ?? 0) > 0)
    .map((def) => plural(stats[def.key], def.one, def.label))
    .join(', ')
}

/** «1 Tor», «2 Tore» */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** Sportarten, in denen ein Hattrick zählt */
const HATTRICK_SPORTS: Sport[] = ['unihockey', 'fussball', 'eishockey']

function badge(id: string, title: string, description: string, icon: Badge['icon'], progress: number, target: number): Badge {
  return { id, title, description, icon, progress: Math.min(progress, target), target, earned: progress >= target }
}

/** Hauptwert je Sportart: Tore, im Volleyball Punkte */
export function mainStat(sport: Sport): { key: string; label: string; one: string } {
  const def = REPORT_STATS[sport][0]
  return { key: def.key, label: def.label, one: def.one }
}

/** Saison läuft von August bis Juli; Schlüssel «2025» für 2025/26 */
export function seasonOf(date: Date): number {
  return date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1
}

export function seasonName(season: number): string {
  return `${season}/${String((season + 1) % 100).padStart(2, '0')}`
}

/** Spiele nach Saison, neueste Saison zuerst */
export function bySeason(games: PlayedGame[]): { season: number; games: PlayedGame[] }[] {
  const groups = new Map<number, PlayedGame[]>()
  for (const g of games) {
    const key = seasonOf(g.info.start)
    groups.set(key, [...(groups.get(key) ?? []), g])
  }
  return [...groups].sort((a, b) => b[0] - a[0]).map(([season, list]) => ({ season, games: list }))
}

/** Werte einer Auswahl an Spielen: Bilanz und Summen je Statistik */
export interface StatTotals {
  games: number
  won: number
  drawn: number
  lost: number
  totals: Record<string, number>
}

export function totalsOf(games: PlayedGame[], sport: Sport): StatTotals {
  const t: StatTotals = { games: 0, won: 0, drawn: 0, lost: 0, totals: {} }
  for (const g of games) {
    if (g.info.sport !== sport) continue
    t.games += 1
    if (g.outcome === 'win') t.won += 1
    if (g.outcome === 'draw') t.drawn += 1
    if (g.outcome === 'loss') t.lost += 1
    for (const def of REPORT_STATS[sport]) t.totals[def.key] = (t.totals[def.key] ?? 0) + (g.entry.stats[def.key] ?? 0)
  }
  return t
}

/** Saisonwerte je Team und Wettbewerb (Liga oder Art des Spiels) */
export interface SeasonLine {
  team: Team
  /** Teamname, für einzelne Spiele die Sammelzeile */
  name: string
  sport: Sport
  competition: string
  totals: StatTotals
}

export function seasonLines(world: World, games: PlayedGame[], season: number): SeasonLine[] {
  const lines = new Map<string, { team: Team; sport: Sport; competition: string; games: PlayedGame[] }>()
  for (const g of games) {
    if (seasonOf(g.info.start) !== season) continue
    const kind = g.info.match.kind
    const competition = kind && kind !== 'league' ? KIND_LABEL[kind] : leagueName(g.info.league) || 'Liga'
    // Einzelne Spiele zählen zusammen, egal unter welchem Namen sie erfasst wurden
    const key = g.team.guest ? `einzeln:${g.info.sport}:${competition}` : `${g.team.id}:${competition}`
    const line = lines.get(key) ?? { team: g.team, sport: g.info.sport, competition, games: [] }
    line.games.push(g)
    lines.set(key, line)
  }
  void world
  return [...lines.values()].map((l) => ({
    team: l.team,
    name: l.team.guest ? SINGLE_GAMES : l.team.name,
    sport: l.sport,
    competition: l.competition,
    totals: totalsOf(l.games, l.sport),
  }))
}

export const KIND_LABEL: Record<MatchKind, string> = {
  league: 'Meisterschaft',
  friendly: 'Freundschaftsspiele',
  cup: 'Cup',
  tournament: 'Turniere',
  pickup: 'Plauschspiele',
}

/** Abzeichen für das eigene Spielen, getrennt von den Fan-Abzeichen */
export function playerBadges(world: World, userId: string): Badge[] {
  const games = playedGames(world, userId)
  if (games.length === 0) return []
  const sports = [...new Set(games.map((g) => g.info.sport))]
  const out: Badge[] = []
  // Meilensteine Spiele: das nächste offene zeigen, erreichte bleiben
  for (const n of [10, 25, 50, 100]) {
    out.push(badge(`p-games-${n}`, `${n} Spiele`, `${n} eigene Spiele gepostet`, n >= 50 ? 'medal' : 'stamp', games.length, n))
    if (games.length < n) break
  }
  // Meilensteine Hauptwert, je Sportart mit eigener Bezeichnung
  for (const sport of sports) {
    const main = mainStat(sport)
    const total = games.filter((g) => g.info.sport === sport).reduce((sum, g) => sum + (g.entry.stats[main.key] ?? 0), 0)
    for (const n of [1, 10, 50, 100]) {
      const title = n === 1 ? `Erste${main.key === 'points' ? 'r' : 's'} ${main.one}` : `${n} ${main.label}`
      out.push(badge(`p-${sport}-${main.key}-${n}`, title, `${SPORT_LABEL[sport]}: ${plural(n, main.one, main.label)}`, 'lightning', total, n))
      if (total < n) break
    }
  }
  // Erster Hattrick, nur wo Tore einzeln zählen
  if (sports.some((s) => HATTRICK_SPORTS.includes(s))) {
    const best = Math.max(0, ...games.filter((g) => HATTRICK_SPORTS.includes(g.info.sport)).map((g) => g.entry.stats.goals ?? 0))
    out.push(badge('p-hattrick', 'Erster Hattrick', '3 Tore in einem Spiel', 'heart', best, 3))
  }
  return out
}

/** Spiele, an denen beide waren, zugesagt oder gespielt haben, neueste zuerst */
export function together(world: World, userId: string): MatchInfo[] {
  const meIn = (info: MatchInfo) => info.iGo || info.iCheckedIn || Boolean(info.myReport)
  const themIn = (info: MatchInfo) =>
    info.friendsGoing.some((u) => u.id === userId) ||
    info.friendsCheckedIn.some((u) => u.id === userId) ||
    info.reports.some((r) => r.user.id === userId)
  return world.matches.filter((info) => meIn(info) && themIn(info)).sort((a, b) => b.start.getTime() - a.start.getTime())
}

/** Eigene Spiele am Stück, mit Bericht; ein Spiel ohne Bericht beendet die Serie */
export function playerStreak(world: World, userId: string, at: Date, skipped: Set<string> = new Set()): number {
  const user = userId === world.me.id ? world.me : world.friends.find((u) => u.id === userId)
  if (!user) return 0
  const past = world.matches
    .filter((i) => i.start < at && (user.teamIds.includes(i.home.id) || user.teamIds.includes(i.away.id)))
    .sort((a, b) => b.start.getTime() - a.start.getTime())
  // Die Serie zählt Spiele, bei denen man dabei war. Wer nichts postet und
  // nicht «Ich spiele» gesagt hat (verletzt, abwesend), unterbricht sie nicht.
  let streak = 0
  for (const info of past) {
    if (info.reports.some((r) => r.user.id === userId)) streak += 1
    else if (
      info.playing.some((u) => u.id === userId) &&
      !skipped.has(info.match.id) &&
      info.start.getTime() < at.getTime() - 3 * 3600_000
    )
      break
  }
  return streak
}
