export type Sport = 'unihockey' | 'fussball' | 'handball' | 'volleyball'

export const SPORT_LABEL: Record<Sport, string> = {
  unihockey: 'Unihockey',
  fussball: 'Fussball',
  handball: 'Handball',
  volleyball: 'Volleyball',
}

export interface Venue {
  id: string
  name: string
  city: string
  /** Kantonskürzel, z. B. "ZH" */
  canton: string
  kind: 'halle' | 'stadion'
  lat: number
  lng: number
}

export interface League {
  id: string
  sport: Sport
  name: string
}

export interface Team {
  id: string
  name: string
  leagueId: string
  venueId: string | null
}

export interface MatchResult {
  home: number
  away: number
  /** z. B. "n.V." */
  note?: string
}

export interface Match {
  id: string
  leagueId: string
  homeTeamId: string
  awayTeamId: string
  venueId: string
  /** Anspielzeit als ISO-Zeitstempel */
  start: string
  result?: MatchResult
}

export interface User {
  id: string
  name: string
  initials: string
  /** Teams, in denen die Person selbst spielt */
  teamIds: string[]
  isMe?: boolean
}

/** Zusage "Ich gehe hin" */
export interface Attendance {
  userId: string
  matchId: string
}

export interface CheckIn {
  userId: string
  matchId: string
  at: string
}
