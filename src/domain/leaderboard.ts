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

/** Crew-Rangliste der laufenden Saison, ich eingeschlossen; beste zuerst */
export function leaderboard(world: World, kind: BoardKind, at: Date): BoardRow[] {
  const season = seasonOf(at)
  const key = mainStat(mainSport(world)).key
  const people = [world.me, ...world.friends]
  const rows = people.map((user) => {
    if (kind === 'watched') return { user, value: world.standings.get(user.id)?.points ?? 0 }
    const games = playedGames(world, user.id).filter((g) => seasonOf(g.info.start) === season)
    if (kind === 'played') return { user, value: games.length }
    return { user, value: games.reduce((sum, g) => sum + (g.entry.stats[key] ?? 0), 0) }
  })
  return rows.sort((a, b) => b.value - a.value || Number(b.user.isMe) - Number(a.user.isMe) || a.user.name.localeCompare(b.user.name, 'de'))
}
