import type { Applause, Attendance, Invitation, InvitationStatus, CheckIn, League, Match, MatchReport, MatchResult, Team, User, Venue } from '../domain/types'
import { addDays, dayKey, startOfWeek } from '../domain/dates'
import { now } from '../domain/clock'
import type { DataSource, ReportInput } from './source'
import venuesJson from './mock/venues.json'
import leaguesJson from './mock/leagues.json'
import teamsJson from './mock/teams.json'
import usersJson from './mock/users.json'
import matchesJson from './mock/matches.json'
import attendancesJson from './mock/attendances.json'
import checkinsJson from './mock/checkins.json'
import reportsJson from './mock/reports.json'
import applauseJson from './mock/applause.json'
import invitationsJson from './mock/invitations.json'

interface RawMatch {
  id: string
  leagueId: string
  homeTeamId: string
  awayTeamId: string
  venueId: string
  /** Wochen relativ zur laufenden Woche */
  week: number
  /** 0 = Montag */
  weekday: number
  time: string
  result?: MatchResult
}

interface StoredState {
  /** Montag der Woche, auf die sich die Spiel-IDs beziehen */
  anchor: string
  goingMatchIds: string[]
  checkIns: { matchId: string; at: string }[]
  /** Freunde, die in der Demo zusammen mit mir eingecheckt haben */
  friendCheckIns?: CheckIn[]
  /** Meine Spielberichte */
  reports?: Omit<MatchReport, 'userId'>[]
  /** Spiele, deren Beitrag ich applaudiert habe */
  applause?: string[]
  /** Einladungen, die ich verschickt habe */
  invites?: { matchId: string; toUserId: string; status: InvitationStatus }[]
  /** Meine Antworten auf Einladungen, Schlüssel "von:spiel" */
  answers?: Record<string, InvitationStatus>
}

type RawReport = Omit<MatchReport, 'at'>
const REPORTS = reportsJson as unknown as RawReport[]

/** Berichte der Beispieldaten entstehen kurz nach dem Spiel */
const REPORT_DELAY_MS = 150 * 60 * 1000

const STORAGE_KEY = 'sportwithme:v1'
const ME = (usersJson as User[]).find((u) => u.isMe)!.id

/** Mock-Daten aus JSON, eigener Zustand in localStorage. */
export class LocalDataSource implements DataSource {
  private readonly anchor = startOfWeek(now())
  private readonly matches: Match[] = (matchesJson as RawMatch[]).map((m) => {
    const day = addDays(this.anchor, m.week * 7 + m.weekday)
    const [h, min] = m.time.split(':').map(Number)
    day.setHours(h, min, 0, 0)
    return {
      id: m.id,
      leagueId: m.leagueId,
      homeTeamId: m.homeTeamId,
      awayTeamId: m.awayTeamId,
      venueId: m.venueId,
      start: day.toISOString(),
      result: m.result,
    }
  })
  private readonly startById = new Map(this.matches.map((m) => [m.id, m.start]))

  private seed(): StoredState {
    return {
      anchor: dayKey(this.anchor),
      goingMatchIds: (attendancesJson as Attendance[]).filter((a) => a.userId === ME).map((a) => a.matchId),
      checkIns: (checkinsJson as Attendance[])
        .filter((c) => c.userId === ME)
        .map((c) => ({ matchId: c.matchId, at: this.startById.get(c.matchId)! })),
      reports: REPORTS
        .filter((r) => r.userId === ME)
        .map(({ userId: _userId, ...r }) => ({ ...r, at: this.reportTime(r.matchId) })),
      applause: (applauseJson as Applause[]).filter((a) => a.userId === ME).map((a) => a.matchId),
    }
  }

  private reportTime(matchId: string): string {
    return new Date(new Date(this.startById.get(matchId)!).getTime() + REPORT_DELAY_MS).toISOString()
  }

  /** Zustand aus einer früheren Version kennt noch keine Berichte */
  private myReports(state: StoredState) {
    return state.reports ?? this.seed().reports!
  }

  private myApplause(state: StoredState) {
    return state.applause ?? this.seed().applause!
  }

  private load(): StoredState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const state = JSON.parse(raw) as StoredState
        // Die Spiele hängen an der laufenden Woche. In einer neuen Woche
        // beginnt die Demo deshalb mit den Ausgangsdaten.
        if (state.anchor === dayKey(this.anchor)) return state
      }
    } catch {
      // unlesbarer Zustand: mit Ausgangsdaten weiterfahren
    }
    const state = this.seed()
    this.save(state)
    return state
  }

  private save(state: StoredState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Speicher voll oder gesperrt: Zustand gilt dann nur für diese Sitzung
    }
  }

  async getVenues() {
    return venuesJson as Venue[]
  }
  async getLeagues() {
    return leaguesJson as League[]
  }
  async getTeams() {
    return teamsJson as Team[]
  }
  async getUsers() {
    return usersJson as User[]
  }
  async getMatches() {
    return this.matches
  }

  async getAttendances(): Promise<Attendance[]> {
    const friends = (attendancesJson as Attendance[]).filter((a) => a.userId !== ME)
    const mine = this.load().goingMatchIds.map((matchId) => ({ userId: ME, matchId }))
    return [...friends, ...mine]
  }

  async getCheckIns(): Promise<CheckIn[]> {
    const friends = (checkinsJson as Attendance[])
      .filter((c) => c.userId !== ME)
      .map((c) => ({ ...c, at: this.startById.get(c.matchId)! }))
    const state = this.load()
    const mine = state.checkIns.map((c) => ({ userId: ME, ...c }))
    return [...friends, ...(state.friendCheckIns ?? []), ...mine]
  }

  async getReports(): Promise<MatchReport[]> {
    const friends = REPORTS
      .filter((r) => r.userId !== ME)
      .map((r) => ({ ...r, at: this.reportTime(r.matchId) }))
    const mine = this.myReports(this.load()).map((r) => ({ userId: ME, ...r }))
    return [...friends, ...mine]
  }

  async getApplause(): Promise<Applause[]> {
    const friends = (applauseJson as Applause[]).filter((a) => a.userId !== ME)
    const mine = this.myApplause(this.load()).map((matchId) => ({ userId: ME, matchId }))
    return [...friends, ...mine]
  }

  async saveReport(matchId: string, input: ReportInput, at: Date) {
    const state = this.load()
    const others = this.myReports(state).filter((r) => r.matchId !== matchId)
    this.save({ ...state, reports: [...others, { matchId, at: at.toISOString(), ...input }] })
    return this.getReports()
  }

  async setApplause(matchId: string, on: boolean) {
    const state = this.load()
    const ids = new Set(this.myApplause(state))
    if (on) ids.add(matchId)
    else ids.delete(matchId)
    this.save({ ...state, applause: [...ids] })
    return this.getApplause()
  }

  async getInvitations(): Promise<Invitation[]> {
    const state = this.load()
    const toMe = (invitationsJson as Omit<Invitation, 'status'>[]).map((i) => ({
      ...i,
      status: state.answers?.[`${i.fromUserId}:${i.matchId}`] ?? ('open' as InvitationStatus),
    }))
    const fromMe = (state.invites ?? []).map((i) => ({ fromUserId: ME, ...i }))
    return [...toMe, ...fromMe]
  }

  async invite(matchId: string, userIds: string[]) {
    const state = this.load()
    const existing = state.invites ?? []
    const added = userIds
      .filter((id) => !existing.some((i) => i.matchId === matchId && i.toUserId === id))
      .map((toUserId) => ({ matchId, toUserId, status: 'open' as InvitationStatus }))
    this.save({ ...state, invites: [...existing, ...added] })
    return this.getInvitations()
  }

  async answerInvitation(matchId: string, fromUserId: string, going: boolean) {
    const state = this.load()
    const answers = { ...state.answers, [`${fromUserId}:${matchId}`]: going ? ('going' as const) : ('declined' as const) }
    const ids = new Set(state.goingMatchIds)
    if (going) ids.add(matchId)
    this.save({ ...state, answers, goingMatchIds: [...ids] })
    return this.getInvitations()
  }

  async demoReplies(matchId: string) {
    const state = this.load()
    let n = 0
    // Die ersten beiden sagen zu, die dritte Person sagt ab, der Rest bleibt offen
    const invites = (state.invites ?? []).map((i) => {
      if (i.matchId !== matchId || i.status !== 'open') return i
      n += 1
      return n <= 2 ? { ...i, status: 'going' as const } : n === 3 ? { ...i, status: 'declined' as const } : i
    })
    this.save({ ...state, invites })
    return this.getInvitations()
  }

  async setAttendance(matchId: string, going: boolean) {
    const state = this.load()
    const ids = new Set(state.goingMatchIds)
    if (going) ids.add(matchId)
    else ids.delete(matchId)
    this.save({ ...state, goingMatchIds: [...ids] })
    return this.getAttendances()
  }

  async checkIn(matchId: string, at: Date) {
    const state = this.load()
    if (!state.checkIns.some((c) => c.matchId === matchId)) {
      // Ohne Backend checkt niemand sonst ein. Für die Demo gelten Freunde
      // mit Zusage als ebenfalls eingecheckt, sobald ich einchecke.
      const companions = (attendancesJson as Attendance[])
        .filter((a) => a.matchId === matchId && a.userId !== ME)
        .map((a) => ({ userId: a.userId, matchId, at: at.toISOString() }))
      this.save({
        ...state,
        checkIns: [...state.checkIns, { matchId, at: at.toISOString() }],
        friendCheckIns: [...(state.friendCheckIns ?? []), ...companions],
      })
    }
    return this.getCheckIns()
  }

  async reset() {
    this.save(this.seed())
  }
}
