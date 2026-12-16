import type { PotmVote, RosterSpot, Team } from './types'
import type { MatchInfo, World } from './world'

const HOUR = 60 * 60 * 1000
/** Wie lange ein Spiel dauert, bis es als vorbei gilt (wie in reports.ts) */
const MATCH_LENGTH = 3 * HOUR
/** Abstimmung: ab einer Stunde nach Anpfiff bis 24 Stunden nach Spielende */
const POTM_OPEN = 1 * HOUR
const POTM_CLOSE = MATCH_LENGTH + 24 * HOUR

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

export interface Nominee {
  userId: string
  name: string
}

/** Wer aus meinem Team gewählt werden kann: Kader mit Konto, sonst wer einen Bericht geschrieben hat */
export function nominees(world: World, info: MatchInfo, team: Team): Nominee[] {
  const list = new Map<string, string>()
  for (const spot of world.roster) {
    if (spot.teamId === team.id && spot.userId && spot.role !== 'coach') list.set(spot.userId, spot.name)
  }
  for (const r of info.reports) if (r.team.id === team.id) list.set(r.user.id, r.user.name)
  for (const u of info.playing) if (u.teamIds.includes(team.id)) list.set(u.id, u.name)
  list.delete(world.me.id)
  return [...list].map(([userId, name]) => ({ userId, name })).sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export interface PotmState {
  /** Abstimmung läuft gerade */
  open: boolean
  /** Ich darf abstimmen (spiele selbst, Resultat liegt vor) */
  canVote: boolean
  myVote: string | null
  votes: number
  /** Gewinner, sobald die Abstimmung vorbei ist und es eine klare Mehrheit gibt */
  winner: string | null
  /** Wer gerade vorne liegt, während die Abstimmung läuft */
  leader: string | null
}

export function tally(votes: PotmVote[], matchId: string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const v of votes) if (v.matchId === matchId) counts.set(v.nomineeId, (counts.get(v.nomineeId) ?? 0) + 1)
  return counts
}

function top(counts: Map<string, number>): string | null {
  let best: string | null = null
  let max = 0
  let tie = false
  for (const [id, n] of counts) {
    if (n > max) {
      best = id
      max = n
      tie = false
    } else if (n === max) tie = true
  }
  return tie ? null : best
}

export function potmState(world: World, info: MatchInfo, at: Date): PotmState {
  const t = at.getTime() - info.start.getTime()
  const open = t >= POTM_OPEN && t <= POTM_CLOSE
  const counts = tally(world.potmVotes, info.match.id)
  const hasResult = Boolean(info.result)
  const leader = top(counts)
  return {
    open,
    canVote: open && hasResult && info.ownMatch,
    myVote: world.potmVotes.find((v) => v.matchId === info.match.id && v.voterId === world.me.id)?.nomineeId ?? null,
    votes: [...counts.values()].reduce((a, b) => a + b, 0),
    winner: t > POTM_CLOSE ? leader : null,
    leader: open ? leader : null,
  }
}

/** Gewinner je Spiel, für Feed und Spielhistorie */
export function potmWinners(world: World, at: Date): Map<string, string> {
  const byMatch = new Map<string, PotmVote[]>()
  for (const v of world.potmVotes) byMatch.set(v.matchId, [...(byMatch.get(v.matchId) ?? []), v])
  const winners = new Map<string, string>()
  for (const [matchId, votes] of byMatch) {
    const info = world.matchById.get(matchId)
    if (!info || at.getTime() - info.start.getTime() <= POTM_CLOSE) continue
    const winner = top(tally(votes, matchId))
    if (winner) winners.set(matchId, winner)
  }
  return winners
}

/** Kader eines Teams mit Konto, für «Wer spielt» */
export function lineup(world: World, info: MatchInfo, team: Team): { spot: RosterSpot | null; name: string; userId: string | null; confirmed: boolean }[] {
  const spots = world.roster.filter((s) => s.teamId === team.id && s.role !== 'coach')
  const confirmed = new Set(info.playing.filter((u) => u.teamIds.includes(team.id)).map((u) => u.id))
  type Row = { spot: RosterSpot | null; name: string; userId: string | null; confirmed: boolean }
  const rows: Row[] = spots.map((spot) => ({
    spot,
    name: spot.name,
    userId: spot.userId,
    confirmed: spot.userId ? confirmed.has(spot.userId) : false,
  }))
  // Wer zugesagt hat, aber nicht im Kader steht
  for (const u of info.playing) {
    if (u.teamIds.includes(team.id) && !spots.some((s) => s.userId === u.id))
      rows.push({ spot: null, name: u.name, userId: u.id, confirmed: true })
  }
  return rows.sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || (a.spot?.number ?? 999) - (b.spot?.number ?? 999))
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
