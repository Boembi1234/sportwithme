import type { Attendance, CheckIn, League, Match, Sport, Team, User, Venue } from './types'
import { dayKey } from './dates'
import {
  collect,
  emptyCollection,
  newItems,
  scoreCheckIn,
  type Collection,
  type ScoreResult,
} from './scoring'

export interface RawData {
  venues: Venue[]
  leagues: League[]
  teams: Team[]
  users: User[]
  matches: Match[]
  attendances: Attendance[]
  checkIns: CheckIn[]
}

/** Ein Spiel mit allem, was die Oberfläche dazu braucht */
export interface MatchInfo {
  match: Match
  start: Date
  day: string
  home: Team
  away: Team
  league: League
  sport: Sport
  venue: Venue
  /** Freunde, die in einem der beiden Teams spielen */
  friendsPlaying: User[]
  /** Freunde, die zugesagt haben */
  friendsGoing: User[]
  iGo: boolean
  iCheckedIn: boolean
  /** Was dieses Spiel für mich neu freischalten würde */
  fresh: { venue: boolean; league: boolean; canton: boolean; sport: boolean }
  isNew: boolean
}

export interface ScoredCheckIn {
  checkIn: CheckIn
  score: ScoreResult
}

export interface UserStanding {
  user: User
  points: number
  collection: Collection
  checkIns: ScoredCheckIn[]
}

export interface World {
  me: User
  friends: User[]
  venues: Venue[]
  leagues: League[]
  matches: MatchInfo[]
  matchById: Map<string, MatchInfo>
  standings: Map<string, UserStanding>
}

function byId<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]))
}

export function buildWorld(raw: RawData): World {
  const me = raw.users.find((u) => u.isMe)!
  const friends = raw.users.filter((u) => !u.isMe)
  const venues = byId(raw.venues)
  const leagues = byId(raw.leagues)
  const teams = byId(raw.teams)
  const users = byId(raw.users)
  const matches = byId(raw.matches)

  const plays = (user: User, m: Match) => user.teamIds.includes(m.homeTeamId) || user.teamIds.includes(m.awayTeamId)

  const checkInsByMatch = new Map<string, CheckIn[]>()
  for (const c of raw.checkIns) {
    const list = checkInsByMatch.get(c.matchId) ?? []
    list.push(c)
    checkInsByMatch.set(c.matchId, list)
  }

  // Punkte und Sammlung jeder Person entstehen aus ihren Check-ins in
  // zeitlicher Reihenfolge. So gibt es genau eine Stelle für die Regeln.
  const standings = new Map<string, UserStanding>()
  for (const user of raw.users) {
    const collection = emptyCollection()
    const scoredPerDay = new Map<string, number>()
    const scored: ScoredCheckIn[] = []
    let points = 0
    const own = raw.checkIns
      .filter((c) => c.userId === user.id && matches.has(c.matchId))
      .sort((a, b) => a.at.localeCompare(b.at))

    for (const checkIn of own) {
      const m = matches.get(checkIn.matchId)!
      const league = leagues.get(m.leagueId)!
      const venue = venues.get(m.venueId)!
      const others = raw.users.filter((u) => u.id !== user.id)
      const day = dayKey(new Date(m.start))
      const item = { venueId: venue.id, leagueId: league.id, canton: venue.canton, sport: league.sport }
      const score = scoreCheckIn({
        ...item,
        ownMatch: plays(user, m),
        friendPlays: others.some((u) => plays(u, m)),
        friendsPresent: (checkInsByMatch.get(m.id) ?? []).filter((c) => c.userId !== user.id && users.has(c.userId)).length,
        collection,
        scoredToday: scoredPerDay.get(day) ?? 0,
      })
      if (score.unscored !== 'ownMatch') collect(collection, item)
      if (!score.unscored) scoredPerDay.set(day, (scoredPerDay.get(day) ?? 0) + 1)
      points += score.total
      scored.push({ checkIn, score })
    }
    standings.set(user.id, { user, points, collection, checkIns: scored })
  }

  const mine = standings.get(me.id)!
  const going = new Map<string, string[]>()
  for (const a of raw.attendances) {
    const list = going.get(a.matchId) ?? []
    list.push(a.userId)
    going.set(a.matchId, list)
  }

  const infos: MatchInfo[] = raw.matches
    .map((match) => {
      const league = leagues.get(match.leagueId)!
      const venue = venues.get(match.venueId)!
      const start = new Date(match.start)
      const attending = going.get(match.id) ?? []
      const fresh = newItems({
        venueId: venue.id,
        leagueId: league.id,
        canton: venue.canton,
        sport: league.sport,
        collection: mine.collection,
      })
      return {
        match,
        start,
        day: dayKey(start),
        home: teams.get(match.homeTeamId)!,
        away: teams.get(match.awayTeamId)!,
        league,
        sport: league.sport,
        venue,
        friendsPlaying: friends.filter((u) => plays(u, match)),
        friendsGoing: friends.filter((u) => attending.includes(u.id)),
        iGo: attending.includes(me.id),
        iCheckedIn: (checkInsByMatch.get(match.id) ?? []).some((c) => c.userId === me.id),
        fresh,
        isNew: fresh.venue || fresh.league || fresh.canton || fresh.sport,
      }
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime())

  return {
    me,
    friends,
    venues: raw.venues,
    leagues: raw.leagues,
    matches: infos,
    matchById: new Map(infos.map((i) => [i.match.id, i])),
    standings,
  }
}
