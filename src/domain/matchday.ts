import type { Team } from './types'
import type { MatchInfo, World } from './world'

const HOUR = 60 * 60 * 1000
/** Wie lange ein Spiel dauert, bis es als vorbei gilt (wie in reports.ts) */
const MATCH_LENGTH = 3 * HOUR

export type Phase = 'before' | 'live' | 'after'

export function phaseOf(info: MatchInfo, at: Date): Phase {
  const t = at.getTime() - info.start.getTime()
  if (t < 0) return 'before'
  if (t < MATCH_LENGTH) return 'live'
  return 'after'
}

/** Mein Team in diesem Spiel, falls ich selbst spiele */
export function myTeamIn(world: World, info: MatchInfo): Team | null {
  return world.myTeams.find((t) => t.id === info.home.id || t.id === info.away.id) ?? null
}

/** Eigene Spiele am selben Tag und Ort mit demselben Team, nach Anpfiff; mindestens zwei */
export function tournamentOf(world: World, info: MatchInfo): MatchInfo[] {
  const team = myTeamIn(world, info)
  if (!team) return [info]
  const games = world.matches
    .filter((m) => m.day === info.day && m.venue.id === info.venue.id && (m.home.id === team.id || m.away.id === team.id))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
  return games.length > 1 ? games : [info]
}
