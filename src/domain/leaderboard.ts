import { mainStat, playedGames, seasonOf } from './player'
import type { Sport, User } from './types'
import type { World } from './world'

export type BoardKind = 'played' | 'main' | 'watched'

export interface BoardRow {
  user: User
  value: number
}

/** Meine Hauptsportart: die des ersten Teams, sonst Unihockey */
export function mainSport(world: World): Sport {
  const team = world.myTeams[0]
  return world.leagues.find((l) => l.id === team?.leagueId)?.sport ?? 'unihockey'
}

/** Bezeichnung der mittleren Liste: «Tore» oder im Volleyball «Punkte» */
export function mainLabel(world: World): string {
  return mainStat(mainSport(world)).label
}

/** Rang mit Gleichstand: gleiche Werte, gleicher Rang («1., 1., 3.») */
export function ranks(rows: BoardRow[]): number[] {
  return rows.map((row) => rows.findIndex((r) => r.value === row.value) + 1)
}

/** Crew-Rangliste der laufenden Saison, ich eingeschlossen; beste zuerst */
export function leaderboard(world: World, kind: BoardKind, at: Date): BoardRow[] {
  const season = seasonOf(at)
  const sport = mainSport(world)
  const key = mainStat(sport).key
  const people = [world.me, ...world.friends.filter((u) => !u.followed)]
  const rows = people.flatMap((user) => {
    // Check-ins von Teamkollegen ohne Freundschaft sehe ich nicht, null Punkte wären falsch
    if (kind === 'watched' && user.viaTeam) return []
    if (kind === 'watched') return [{ user, value: world.standings.get(user.id)?.points ?? 0 }]
    const all = playedGames(world, user.id).filter((g) => seasonOf(g.info.start) === season)
    // Wer nicht selbst spielt, steht nicht in einer Spieler-Rangliste
    if (all.length === 0 && !user.isMe) return []
    if (kind === 'played') return [{ user, value: all.length }]
    // Tore nur innerhalb derselben Sportart vergleichen
    const games = all.filter((g) => g.info.sport === sport)
    if (games.length === 0 && !user.isMe) return []
    return [{ user, value: games.reduce((sum, g) => sum + (g.entry.stats[key] ?? 0), 0) }]
  })
  return rows.sort((a, b) => b.value - a.value || Number(b.user.isMe) - Number(a.user.isMe) || a.user.name.localeCompare(b.user.name, 'de'))
}
