import { mainStat, playedGames, seasonName, seasonOf, statLine, type PlayedGame } from './player'
import type { Sport } from './types'
import type { World } from './world'

export interface Recap {
  season: number
  label: string
  games: number
  sport: Sport | null
  mainLabel: string
  mainValue: number
  /** Verschiedene Hallen, gespielt und zugeschaut */
  venues: number
  best: PlayedGame | null
  bestLine: string
  longestStreak: number
}

/** Saison endet Ende Juli */
export function seasonEnd(season: number): Date {
  return new Date(season + 1, 7, 1)
}

/** Rückblick zeigen, sobald die Saison vorbei ist oder ab Juni ihres letzten Halbjahrs */
export function recapReady(season: number, at: Date): boolean {
  return at >= new Date(season + 1, 5, 1)
}

export function parseSeason(param: string): number | null {
  const m = /^(\d{4})/.exec(param)
  return m ? Number(m[1]) : null
}

export function seasonParam(season: number): string {
  return seasonName(season).replace('/', '-')
}

function score(g: PlayedGame): number {
  const s = g.entry.stats
  return (s.goals ?? 0) * 2 + (s.points ?? 0) + (s.assists ?? 0) + (g.outcome === 'win' ? 1 : 0)
}

export function recap(world: World, userId: string, season: number): Recap {
  const games = playedGames(world, userId).filter((g) => seasonOf(g.info.start) === season)
  const sports = new Map<Sport, number>()
  for (const g of games) sports.set(g.info.sport, (sports.get(g.info.sport) ?? 0) + 1)
  const sport = [...sports].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  const main = mainStat(sport ?? 'unihockey')
  const mainValue = games.filter((g) => g.info.sport === sport).reduce((sum, g) => sum + (g.entry.stats[main.key] ?? 0), 0)

  const venues = new Set(games.filter((g) => !g.info.venue.approx).map((g) => g.info.venue.id))
  for (const c of world.standings.get(userId)?.checkIns ?? []) {
    const info = world.matchById.get(c.checkIn.matchId)
    if (info && seasonOf(info.start) === season && !info.venue.approx) venues.add(info.venue.id)
  }

  const best = [...games].sort((a, b) => score(b) - score(a))[0] ?? null

  // Längste Serie: eigene Teamspiele am Stück mit Bericht
  const user = userId === world.me.id ? world.me : world.friends.find((u) => u.id === userId)
  const schedule = world.matches
    .filter((i) => seasonOf(i.start) === season && i.start < new Date() && user && (user.teamIds.includes(i.home.id) || user.teamIds.includes(i.away.id)))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
  let run = 0
  let longest = 0
  for (const info of schedule) {
    if (info.reports.some((r) => r.user.id === userId)) longest = Math.max(longest, ++run)
    else run = 0
  }
  longest = Math.max(longest, games.length > 0 ? 1 : 0)

  return {
    season,
    label: seasonName(season),
    games: games.length,
    sport,
    mainLabel: main.label,
    mainValue,
    venues: venues.size,
    best,
    bestLine: best ? statLine(best.info.sport, best.entry.stats) : '',
    longestStreak: longest,
  }
}
