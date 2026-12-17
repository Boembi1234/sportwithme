import { mainStat, playedGames, seasonOf } from './player'
import type { Sport, User } from './types'
import type { MatchInfo, World } from './world'

/** Wie zwei Personen an einem Spiel beteiligt waren; als Spieler zählt, wer einen Bericht gepostet hat */
export type SharedKind = 'teammates' | 'opponents' | 'iWatched' | 'theyWatched' | 'fans'

export interface SharedGame {
  info: MatchInfo
  kind: SharedKind
  /** Bei «teammates»: gemeinsam gewonnen */
  won: boolean
}

export interface DuelRow {
  label: string
  me: number
  them: number
}

export interface Comparison {
  shared: SharedGame[]
  counts: Record<SharedKind, number>
  winsTogether: number
  /** Sportart, in der beide diese Saison gespielt haben, sonst `null` */
  sport: Sport | null
  rows: DuelRow[]
}

const MILESTONES = [5, 10, 25, 50, 100]

function role(info: MatchInfo, userId: string, me: User): { team?: string; fan: boolean } {
  const report = info.reports.find((r) => r.user.id === userId)
  if (report) return { team: report.team.id, fan: false }
  const fan =
    userId === me.id
      ? info.iCheckedIn
      : info.friendsCheckedIn.some((u) => u.id === userId)
  return { fan }
}

/** Ein vergangenes Spiel, an dem beide waren, und wie */
export function sharedKind(world: World, info: MatchInfo, userId: string): SharedKind | null {
  const me = role(info, world.me.id, world.me)
  const them = role(info, userId, world.me)
  if (me.team && them.team) return me.team === them.team ? 'teammates' : 'opponents'
  if (me.team && them.fan) return 'theyWatched'
  if (them.team && me.fan) return 'iWatched'
  if (me.fan && them.fan) return 'fans'
  return null
}

/** Alle vergangenen gemeinsamen Spiele, älteste zuerst */
export function sharedGames(world: World, userId: string, at: Date): SharedGame[] {
  return world.matches
    .filter((info) => info.start <= at)
    .flatMap((info) => {
      const kind = sharedKind(world, info, userId)
      if (!kind) return []
      const mine = info.reports.find((r) => r.user.id === world.me.id)
      const won = kind === 'teammates' && Boolean(mine && info.result) && (() => {
        const r = info.result!
        const own = mine!.team.id === info.home.id ? r.home : r.away
        const other = mine!.team.id === info.home.id ? r.away : r.home
        return own > other
      })()
      return [{ info, kind, won }]
    })
    .sort((a, b) => a.info.start.getTime() - b.info.start.getTime())
}

/** «Ihr im Vergleich»: gemeinsame Spiele und die Saison nebeneinander */
export function compare(world: World, userId: string, at: Date): Comparison {
  const shared = sharedGames(world, userId, at)
  const counts: Record<SharedKind, number> = { teammates: 0, opponents: 0, iWatched: 0, theyWatched: 0, fans: 0 }
  for (const s of shared) counts[s.kind] += 1
  const season = seasonOf(at)
  const mine = playedGames(world, world.me.id).filter((g) => seasonOf(g.info.start) === season)
  const theirs = playedGames(world, userId).filter((g) => seasonOf(g.info.start) === season)
  // Gemeinsame Sportart: die, in der beide zusammen am meisten gespielt haben
  const sports = [...new Set(mine.map((g) => g.info.sport))].filter((s) => theirs.some((g) => g.info.sport === s))
  const sport = sports.sort(
    (a, b) =>
      mine.filter((g) => g.info.sport === b).length + theirs.filter((g) => g.info.sport === b).length -
      (mine.filter((g) => g.info.sport === a).length + theirs.filter((g) => g.info.sport === a).length),
  )[0] ?? null
  const wins = (list: typeof mine) => list.filter((g) => g.outcome === 'win').length
  const rows: DuelRow[] = []
  if (mine.length + theirs.length > 0) {
    rows.push({ label: 'Spiele', me: mine.length, them: theirs.length })
    rows.push({ label: 'Siege', me: wins(mine), them: wins(theirs) })
  }
  if (sport) {
    const stat = mainStat(sport)
    const sum = (list: typeof mine) => list.filter((g) => g.info.sport === sport).reduce((n, g) => n + (g.entry.stats[stat.key] ?? 0), 0)
    rows.push({ label: stat.label, me: sum(mine), them: sum(theirs) })
  }
  const halls = (id: string) => world.standings.get(id)?.collection.venues.size ?? 0
  const hallsMe = halls(world.me.id)
  const hallsThem = halls(userId)
  if (hallsMe + hallsThem > 0) rows.push({ label: 'Hallen als Fan', me: hallsMe, them: hallsThem })
  return {
    shared,
    counts,
    winsTogether: shared.filter((s) => s.won).length,
    sport,
    rows,
  }
}

/**
 * Meilenstein für einen Beitrag: ist dieses Spiel das 5., 10., 25. … gemeinsame
 * mit dieser Person, steht «Du und Tim: 10. gemeinsames Spiel» daran.
 */
export function sharedMilestone(world: World, info: MatchInfo, user: User, at: Date): string | null {
  if (user.id === world.me.id || !sharedKind(world, info, user.id)) return null
  const shared = sharedGames(world, user.id, at)
  const index = shared.findIndex((s) => s.info.match.id === info.match.id)
  const n = index + 1
  if (index < 0 || !MILESTONES.includes(n)) return null
  return `Du und ${user.name.split(' ')[0]}: ${n}. gemeinsames Spiel`
}
