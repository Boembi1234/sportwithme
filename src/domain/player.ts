import type { Badge } from './badges'
import { outcome, REPORT_STATS, type Outcome } from './reports'
import type { Sport, Team } from './types'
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
    return { team, sport: league?.sport ?? 'unihockey', league: league?.name ?? '', games: 0, won: 0, drawn: 0, lost: 0, totals: {} }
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
const HATTRICK_SPORTS: Sport[] = ['unihockey', 'fussball']

function badge(id: string, title: string, description: string, icon: Badge['icon'], progress: number, target: number): Badge {
  return { id, title, description, icon, progress: Math.min(progress, target), target, earned: progress >= target }
}

/** Abzeichen für das eigene Spielen, getrennt von den Fan-Abzeichen */
export function playerBadges(world: World, userId: string): Badge[] {
  const games = playedGames(world, userId)
  if (games.length === 0) return []
  const sports = new Set(games.map((g) => g.info.sport))
  const wins = games.filter((g) => g.outcome === 'win').length
  const out = [
    badge('p-first', 'Erstes Resultat', 'Ein eigenes Spiel gepostet', 'stamp', games.length, 1),
    badge('p-ten', 'Zehn Spiele', '10 eigene Spiele gepostet', 'medal', games.length, 10),
    badge('p-wins', 'Siegesserie', '5 Siege gepostet', 'lightning', wins, 5),
  ]
  // Hattrick nur, wo Tore einzeln zählen
  if ([...sports].some((s) => HATTRICK_SPORTS.includes(s))) {
    const best = Math.max(0, ...games.filter((g) => HATTRICK_SPORTS.includes(g.info.sport)).map((g) => g.entry.stats.goals ?? 0))
    out.push(badge('p-hattrick', 'Hattrick', '3 Tore in einem Spiel', 'heart', best, 3))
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
export function playerStreak(world: World, userId: string, at: Date): number {
  const user = userId === world.me.id ? world.me : world.friends.find((u) => u.id === userId)
  if (!user) return 0
  const past = world.matches
    .filter((i) => i.start < at && (user.teamIds.includes(i.home.id) || user.teamIds.includes(i.away.id)))
    .sort((a, b) => b.start.getTime() - a.start.getTime())
  let streak = 0
  for (const info of past) {
    if (info.reports.some((r) => r.user.id === userId)) streak += 1
    else if (streak > 0 || info.start.getTime() < at.getTime() - 3 * 3600_000) break
  }
  return streak
}
