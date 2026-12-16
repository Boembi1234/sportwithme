import type { CheckInPost, Meetup, Sport, TeamInvite, Applause, Attendance, Invitation, CheckIn, League, Match, MatchReport, MatchResult, Team, User, Venue } from '../domain/types'

/** Was die angemeldete Person in einem Spielbericht festhält */
export interface ReportInput {
  stats: Record<string, number>
  note?: string
  /** Bestehende Bildadresse behalten, neue Data-URL hochladen, ohne Angabe kein Foto */
  photo?: string
  result?: MatchResult
}

export interface VenueInput {
  name: string
  city: string
  canton: string
  kind: Venue['kind']
  lat: number
  lng: number
}

export interface TeamInput {
  /** Name des Vereins */
  name: string
  label?: string
  sport: Sport
  /** Name der Liga; eine unbekannte Liga wird angelegt */
  league: string
  venueId: string | null
}

export interface FixtureInput {
  /** Name des Gegners; ein unbekannter Gegner wird als Team angelegt */
  opponent: string
  home: boolean
  start: string
  venueId: string
  /** Kennung beim Verband; ein bekanntes Spiel wird nachgeführt statt doppelt erfasst */
  externalId?: string
}

export interface FixtureResult {
  added: number
  /** Bekannte Spiele mit neuer Zeit oder Halle */
  moved: number
}

/**
 * Einzige Schnittstelle zwischen Oberfläche und Daten. Alles ist asynchron,
 * damit sich die lokale Umsetzung später ohne Änderung an den Screens durch
 * Supabase ersetzen lässt.
 */
export interface DataSource {
  getVenues(): Promise<Venue[]>
  getLeagues(): Promise<League[]>
  getTeams(): Promise<Team[]>
  /** Angemeldete Person und ihre Freunde */
  getUsers(): Promise<User[]>
  getMatches(): Promise<Match[]>
  getAttendances(): Promise<Attendance[]>
  getCheckIns(): Promise<CheckIn[]>
  getReports(): Promise<MatchReport[]>
  getApplause(): Promise<Applause[]>
  getInvitations(): Promise<Invitation[]>
  /** Abmachungen, an denen ich beteiligt bin */
  getMeetups(): Promise<Meetup[]>
  /** Treffpunkt meiner Abmachung zu einem Spiel festlegen */
  setMeetupNote(matchId: string, note: string): Promise<Meetup[]>

  /** Zusage "Ich gehe hin" der angemeldeten Person setzen oder zurücknehmen */
  setAttendance(matchId: string, going: boolean): Promise<Attendance[]>
  /** Angemeldete Person an einem Spiel einchecken */
  /** Einchecken; mit `post` Foto und Notiz dazu, auch nachträglich */
  checkIn(matchId: string, at: Date, post?: CheckInPost): Promise<CheckIn[]>
  /** Spielbericht der angemeldeten Person anlegen oder ersetzen */
  saveReport(matchId: string, input: ReportInput, at: Date): Promise<MatchReport[]>
  /** Dem Beitrag zu einem Spiel applaudieren oder den Applaus zurücknehmen */
  setApplause(matchId: string, on: boolean): Promise<Applause[]>
  /** Freunde an ein Spiel einladen */
  invite(matchId: string, userIds: string[]): Promise<Invitation[]>
  /** Auf die Einladung einer Person antworten */
  answerInvitation(matchId: string, fromUserId: string, going: boolean): Promise<Invitation[]>
  /** Nur Demo: lässt eingeladene Freunde antworten, weil es kein Backend gibt */
  demoReplies?(matchId: string): Promise<Invitation[]>
  getTeamInvites(): Promise<TeamInvite[]>
  /** Eine fehlende Halle erfassen */
  createVenue(input: VenueInput): Promise<Venue>
  /** Ein Team erfassen; der Verein entsteht mit seinem ersten Team */
  createTeam(input: TeamInput): Promise<Team>
  /** Festhalten, ob die angemeldete Person in einem Team spielt */
  setMyTeam(teamId: string, member: boolean): Promise<void>
  /** Spiele eines Teams erfassen oder nachführen */
  addFixtures(teamId: string, fixtures: FixtureInput[]): Promise<FixtureResult>
  /** Kalender-Abo am Team hinterlegen */
  setTeamCalendar(teamId: string, url: string): Promise<void>
  inviteToTeam(teamId: string, userIds: string[]): Promise<TeamInvite[]>
  /** Auf die Einladung in ein Team antworten; beitreten heisst dort spielen */
  answerTeamInvite(teamId: string, join: boolean): Promise<void>
  /** Nur mit Konto: Profil einer Person, z. B. aus einem Freundes-Link */
  getProfile?(userId: string): Promise<User | null>
  /** Nur mit Konto: Freundschaft in beide Richtungen schliessen */
  addFriend?(userId: string): Promise<void>
  /** Nur Demo: lässt eingeladene Teamkollegen antworten */
  demoTeamReplies?(teamId: string): Promise<TeamInvite[]>
  /** Lokalen Zustand auf die Ausgangsdaten zurücksetzen */
  reset(): Promise<void>
}
