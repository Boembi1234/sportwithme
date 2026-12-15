import type { Applause, Attendance, CheckIn, League, Match, MatchReport, MatchResult, Team, User, Venue } from '../domain/types'

/** Was die angemeldete Person in einem Spielbericht festhält */
export interface ReportInput {
  stats: Record<string, number>
  note?: string
  result?: MatchResult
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

  /** Zusage "Ich gehe hin" der angemeldeten Person setzen oder zurücknehmen */
  setAttendance(matchId: string, going: boolean): Promise<Attendance[]>
  /** Angemeldete Person an einem Spiel einchecken */
  checkIn(matchId: string, at: Date): Promise<CheckIn[]>
  /** Spielbericht der angemeldeten Person anlegen oder ersetzen */
  saveReport(matchId: string, input: ReportInput, at: Date): Promise<MatchReport[]>
  /** Dem Beitrag zu einem Spiel applaudieren oder den Applaus zurücknehmen */
  setApplause(matchId: string, on: boolean): Promise<Applause[]>
  /** Lokalen Zustand auf die Ausgangsdaten zurücksetzen */
  reset(): Promise<void>
}
