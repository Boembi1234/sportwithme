import type { Attendance, CheckIn, League, Match, Team, User, Venue } from '../domain/types'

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

  /** Zusage "Ich gehe hin" der angemeldeten Person setzen oder zurücknehmen */
  setAttendance(matchId: string, going: boolean): Promise<Attendance[]>
  /** Angemeldete Person an einem Spiel einchecken */
  checkIn(matchId: string, at: Date): Promise<CheckIn[]>
  /** Lokalen Zustand auf die Ausgangsdaten zurücksetzen */
  reset(): Promise<void>
}
