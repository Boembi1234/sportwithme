import type { Sport } from './types'

/** Punkteregeln an einem Ort. Alle Ligen zählen gleich. */
export const POINTS = {
  visit: 10,
  newVenue: 15,
  newLeague: 20,
  newCanton: 25,
  newSport: 30,
  friendPlays: 10,
  perFriendPresent: 5,
  friendsPresentMax: 15,
  scoredMatchesPerDay: 3,
} as const

export type ScoreKey = 'visit' | 'newVenue' | 'newLeague' | 'newCanton' | 'newSport' | 'friendPlays' | 'friendsPresent'

export interface ScoreLine {
  key: ScoreKey
  points: number
}

export type UnscoredReason = 'ownMatch' | 'dailyLimit'

export interface ScoreResult {
  lines: ScoreLine[]
  total: number
  /** gesetzt, wenn das Spiel keine Punkte gibt */
  unscored?: UnscoredReason
}

export interface Collection {
  venues: Set<string>
  leagues: Set<string>
  cantons: Set<string>
  sports: Set<Sport>
}

export function emptyCollection(): Collection {
  return { venues: new Set(), leagues: new Set(), cantons: new Set(), sports: new Set() }
}

export interface ScoreInput {
  venueId: string
  leagueId: string
  canton: string
  sport: Sport
  /** Ort ohne Standort: weder Halle noch Kanton zählen */
  approx?: boolean
  /** Die Person spielt selbst in einem der beiden Teams */
  ownMatch: boolean
  /** Mindestens ein Freund spielt in einem der beiden Teams */
  friendPlays: boolean
  /** Anzahl Freunde, die am selben Spiel eingecheckt sind */
  friendsPresent: number
  /** Was die Person vor diesem Check-in schon gesammelt hat */
  collection: Collection
  /** Bereits gewertete Spiele am selben Tag */
  scoredToday: number
}

/** Was an diesem Spiel neu wäre, unabhängig davon, ob es gewertet wird */
export function newItems(input: Pick<ScoreInput, 'venueId' | 'leagueId' | 'canton' | 'sport' | 'collection' | 'approx'>) {
  const c = input.collection
  return {
    venue: !input.approx && !c.venues.has(input.venueId),
    league: !c.leagues.has(input.leagueId),
    canton: !input.approx && !c.cantons.has(input.canton),
    sport: !c.sports.has(input.sport),
  }
}

export function scoreCheckIn(input: ScoreInput): ScoreResult {
  if (input.ownMatch) return { lines: [], total: 0, unscored: 'ownMatch' }
  if (input.scoredToday >= POINTS.scoredMatchesPerDay) return { lines: [], total: 0, unscored: 'dailyLimit' }

  const fresh = newItems(input)
  const lines: ScoreLine[] = [{ key: 'visit', points: POINTS.visit }]
  if (fresh.venue) lines.push({ key: 'newVenue', points: POINTS.newVenue })
  if (fresh.league) lines.push({ key: 'newLeague', points: POINTS.newLeague })
  if (fresh.canton) lines.push({ key: 'newCanton', points: POINTS.newCanton })
  if (fresh.sport) lines.push({ key: 'newSport', points: POINTS.newSport })
  if (input.friendPlays) lines.push({ key: 'friendPlays', points: POINTS.friendPlays })
  if (input.friendsPresent > 0) {
    lines.push({
      key: 'friendsPresent',
      points: Math.min(input.friendsPresent * POINTS.perFriendPresent, POINTS.friendsPresentMax),
    })
  }
  return { lines, total: lines.reduce((sum, l) => sum + l.points, 0) }
}

/** Trägt ein besuchtes Spiel in die Sammlung ein (auch ohne Punkte, ausser bei eigenen Spielen). */
export function collect(collection: Collection, input: Pick<ScoreInput, 'venueId' | 'leagueId' | 'canton' | 'sport' | 'approx'>) {
  if (!input.approx) {
    collection.venues.add(input.venueId)
    collection.cantons.add(input.canton)
  }
  collection.leagues.add(input.leagueId)
  collection.sports.add(input.sport)
}
