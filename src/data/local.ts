import type { Cheer, Comment, FlagTarget, MatchPlayer, ResultFlag, CheckInPost, Meetup, TeamInvite, Applause, Attendance, Invitation, InvitationStatus, CheckIn, League, Match, MatchReport, MatchResult, Team, User, Venue } from '../domain/types'
import { addDays, dayKey, startOfWeek } from '../domain/dates'
import { now } from '../domain/clock'
import { normalize } from '../domain/ics'
import type { DataSource, FixtureInput, FixtureResult, ReportInput, TeamInput, VenueInput } from './source'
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
import meetupsJson from './mock/meetups.json'
import commentsJson from './mock/comments.json'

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
  checkIns: { matchId: string; at: string; note?: string; photo?: string }[]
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
  /** Treffpunkte meiner Abmachungen je Spiel */
  meetupNotes?: Record<string, string>
  /** Selbst erfasste Hallen, Ligen, Teams und Spiele */
  custom?: Custom
  /** Teams, in denen ich spiele; ohne Eintrag gelten die Beispieldaten */
  myTeamIds?: string[]
  teamInvites?: TeamInvite[]
  /** Kalender-Abos je Team */
  calendars?: Record<string, string>
  /** Meine Ansagen «Ich spiele heute» */
  playing?: MatchPlayer[]
  comments?: Comment[]
  /** Kommentare der Beispieldaten, die ich gelöscht habe, gibt es nicht; nur eigene */
  cheers?: Cheer[]
  flags?: ResultFlag[]
  /** Korrigierte Resultate nach Meldungen */
  results?: Record<string, MatchResult>
  blocks?: string[]
  /** Eigener Name und Foto in der Demo */
  profile?: { name?: string; avatar?: string | null }
}

interface Custom {
  venues: Venue[]
  leagues: League[]
  teams: Team[]
  matches: Match[]
}

const EMPTY: Custom = { venues: [], leagues: [], teams: [], matches: [] }
/** Initialen aus Vor- und Nachname, wie in der Datenbank */
export function initialsOf(name: string) {
  const [first = '', second = ''] = name.trim().split(/\s+/)
  return (first.slice(0, 1) + (second.slice(0, 1) || first.slice(1, 2))).toUpperCase()
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const same = (a: string, b: string) => normalize(a) === normalize(b)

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
        // Selbst Erfasstes hängt nicht an der Woche und bleibt erhalten
        const next = { ...this.seed(), custom: state.custom, myTeamIds: state.myTeamIds, teamInvites: state.teamInvites, calendars: state.calendars, blocks: state.blocks, profile: state.profile }
        this.save(next)
        return next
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

  private custom(state = this.load()): Custom {
    return state.custom ?? EMPTY
  }

  async getVenues() {
    return [...(venuesJson as Venue[]), ...this.custom().venues]
  }
  async getLeagues() {
    return [...(leaguesJson as League[]), ...this.custom().leagues]
  }
  async getTeams() {
    const calendars = this.load().calendars ?? {}
    return [...(teamsJson as Team[]), ...this.custom().teams].map((t) => (calendars[t.id] ? { ...t, calendarUrl: calendars[t.id] } : t))
  }

  async setTeamCalendar(teamId: string, url: string) {
    const state = this.load()
    this.save({ ...state, calendars: { ...state.calendars, [teamId]: url } })
  }
  async getUsers() {
    const state = this.load()
    const joined = (state.teamInvites ?? []).filter((i) => i.status === 'joined')
    const blocked = new Set(state.blocks ?? [])
    return (usersJson as User[]).filter((u) => !blocked.has(u.id)).map((user) => {
      if (user.isMe) {
        const name = state.profile?.name ?? user.name
        return { ...user, name, initials: initialsOf(name), teamIds: state.myTeamIds ?? user.teamIds, avatarUrl: state.profile?.avatar ?? undefined }
      }
      const extra = joined.filter((i) => i.toUserId === user.id && !user.teamIds.includes(i.teamId)).map((i) => i.teamId)
      return extra.length ? { ...user, teamIds: [...user.teamIds, ...extra] } : user
    })
  }
  async getMatches() {
    const state = this.load()
    const fixed = state.results ?? {}
    return [...this.matches, ...this.custom(state).matches].map((m) => {
      if (fixed[m.id]) return { ...m, result: fixed[m.id], resultStatus: 'confirmed' as const }
      if (m.result) return { ...m, resultStatus: 'confirmed' as const }
      // Ohne Verbandsresultat gilt das erste Resultat aus einem Bericht
      const first = REPORTS.find((r) => r.matchId === m.id && r.result)
      return first ? { ...m, result: first.result, resultBy: first.userId, resultStatus: 'reported' as const } : m
    })
  }

  async getTeamInvites() {
    return this.load().teamInvites ?? []
  }

  async createVenue(input: VenueInput) {
    const state = this.load()
    const custom = this.custom(state)
    const venue: Venue = { id: newId('v'), ...input, custom: true }
    this.save({ ...state, custom: { ...custom, venues: [...custom.venues, venue] } })
    return venue
  }

  async createTeam(input: TeamInput) {
    const state = this.load()
    const custom = this.custom(state)
    const known = (await this.getLeagues()).find((l) => l.sport === input.sport && same(l.name, input.league))
    const league: League = known ?? { id: newId('l'), sport: input.sport, name: input.league.trim() }
    const team: Team = {
      id: newId('t'),
      name: input.name.trim(),
      label: input.label?.trim() || undefined,
      leagueId: league.id,
      venueId: input.venueId,
      custom: true,
    }
    this.save({
      ...state,
      custom: { ...custom, leagues: known ? custom.leagues : [...custom.leagues, league], teams: [...custom.teams, team] },
    })
    return team
  }

  async setMyTeam(teamId: string, member: boolean) {
    const state = this.load()
    const ids = new Set(state.myTeamIds ?? (usersJson as User[]).find((u) => u.isMe)!.teamIds)
    if (member) ids.add(teamId)
    else ids.delete(teamId)
    this.save({ ...state, myTeamIds: [...ids] })
  }

  async addFixtures(teamId: string, fixtures: FixtureInput[]): Promise<FixtureResult> {
    const state = this.load()
    const custom = this.custom(state)
    const teams = await this.getTeams()
    const team = teams.find((t) => t.id === teamId)!
    const existing = await this.getMatches()
    const newTeams: Team[] = []
    const matches: Match[] = []
    // Bekannte Spiele aus dem Abo: Zeit und Halle nachführen
    let moved = 0
    const updated = custom.matches.map((m) => {
      const again = fixtures.find((f) => f.externalId && f.externalId === m.externalId)
      if (!again || (again.start === m.start && again.venueId === m.venueId)) return m
      moved += 1
      return { ...m, start: again.start, venueId: again.venueId }
    })
    for (const fixture of fixtures) {
      if (fixture.externalId && existing.some((m) => m.externalId === fixture.externalId)) continue
      // Dasselbe Team zur selben Zeit: Das Spiel ist schon erfasst
      const taken = [...existing, ...matches].some(
        (m) => m.start === fixture.start && (m.homeTeamId === teamId || m.awayTeamId === teamId),
      )
      if (taken) continue
      let opponent = [...teams, ...newTeams].find(
        (t) => t.id !== teamId && t.leagueId === team.leagueId && same(t.name, fixture.opponent),
      )
      if (!opponent) {
        opponent = { id: newId('t'), name: fixture.opponent.trim(), leagueId: team.leagueId, venueId: null, custom: true, opponent: true }
        newTeams.push(opponent)
      }
      matches.push({
        id: newId('m'),
        leagueId: team.leagueId,
        homeTeamId: fixture.home ? teamId : opponent.id,
        awayTeamId: fixture.home ? opponent.id : teamId,
        venueId: fixture.venueId,
        start: fixture.start,
        externalId: fixture.externalId,
      })
    }
    this.save({ ...state, custom: { ...custom, teams: [...custom.teams, ...newTeams], matches: [...updated, ...matches] } })
    return { added: matches.length, moved }
  }

  async inviteToTeam(teamId: string, userIds: string[]) {
    const state = this.load()
    const existing = state.teamInvites ?? []
    const added = userIds
      .filter((id) => !existing.some((i) => i.teamId === teamId && i.toUserId === id))
      .map((toUserId) => ({ teamId, toUserId, status: 'open' as const }))
    this.save({ ...state, teamInvites: [...existing, ...added] })
    return this.getTeamInvites()
  }

  async answerTeamInvite(teamId: string, join: boolean) {
    const state = this.load()
    const teamInvites = (state.teamInvites ?? []).map((i) =>
      i.teamId === teamId && i.toUserId === ME ? { ...i, status: join ? ('joined' as const) : ('declined' as const) } : i,
    )
    this.save({ ...state, teamInvites })
    if (join) await this.setMyTeam(teamId, true)
  }

  async demoTeamReplies(teamId: string) {
    const state = this.load()
    let n = 0
    // Die ersten beiden treten bei, die dritte Person lehnt ab, der Rest bleibt offen
    const teamInvites = (state.teamInvites ?? []).map((i) => {
      if (i.teamId !== teamId || i.status !== 'open') return i
      n += 1
      return n <= 2 ? { ...i, status: 'joined' as const } : n === 3 ? { ...i, status: 'declined' as const } : i
    })
    this.save({ ...state, teamInvites })
    return teamInvites
  }

  async getAttendances(): Promise<Attendance[]> {
    const friends = (attendancesJson as Attendance[]).filter((a) => a.userId !== ME)
    const mine = this.load().goingMatchIds.map((matchId) => ({ userId: ME, matchId }))
    return [...friends, ...mine]
  }

  async getCheckIns(): Promise<CheckIn[]> {
    const friends = (checkinsJson as (Attendance & { note?: string })[])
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
    // Einladungen der Beispielfreunde: an mich und an andere in derselben Abmachung
    const toMe = (invitationsJson as (Omit<Invitation, 'status'> & { status?: InvitationStatus })[]).map((i) => ({
      ...i,
      status: i.toUserId === ME ? (state.answers?.[`${i.fromUserId}:${i.matchId}`] ?? ('open' as InvitationStatus)) : (i.status ?? ('open' as InvitationStatus)),
    }))
    const fromMe = (state.invites ?? []).map((i) => ({ fromUserId: ME, ...i }))
    return [...toMe, ...fromMe]
  }

  async getMeetups(): Promise<Meetup[]> {
    const mine = Object.entries(this.load().meetupNotes ?? {}).map(([matchId, note]) => ({ fromUserId: ME, matchId, note }))
    return [...(meetupsJson as Meetup[]), ...mine]
  }

  async setMeetupNote(matchId: string, note: string) {
    const state = this.load()
    const notes = { ...state.meetupNotes }
    if (note.trim()) notes[matchId] = note.trim()
    else delete notes[matchId]
    this.save({ ...state, meetupNotes: notes })
    return this.getMeetups()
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

  async checkIn(matchId: string, at: Date, post?: CheckInPost) {
    if (post) {
      const state = this.load()
      if (!state.checkIns.some((c) => c.matchId === matchId)) await this.checkIn(matchId, at)
      const next = this.load()
      this.save({ ...next, checkIns: next.checkIns.map((c) => (c.matchId === matchId ? { ...c, note: post.note, photo: post.photo } : c)) })
      return this.getCheckIns()
    }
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

  async getMatchPlayers(): Promise<MatchPlayer[]> {
    // Beispielfreunde, deren Team heute spielt, haben angesagt
    const today = dayKey(now())
    const users = usersJson as User[]
    const friends: MatchPlayer[] = this.matches
      .filter((m) => dayKey(new Date(m.start)) === today)
      .flatMap((m) =>
        users
          .filter((u) => !u.isMe && (u.teamIds.includes(m.homeTeamId) || u.teamIds.includes(m.awayTeamId)))
          .map((u) => ({
            userId: u.id,
            matchId: m.id,
            teamId: u.teamIds.includes(m.homeTeamId) ? m.homeTeamId : m.awayTeamId,
            status: 'plays' as const,
            at: new Date(new Date(m.start).getTime() - 6 * 3600_000).toISOString(),
          })),
      )
    return [...friends, ...(this.load().playing ?? [])]
  }

  async setPlaying(matchId: string, teamId: string | null, plays: boolean) {
    const state = this.load()
    const others = (state.playing ?? []).filter((p) => p.matchId !== matchId)
    const mine: MatchPlayer[] = plays ? [{ userId: ME, matchId, teamId: teamId ?? undefined, status: 'plays', at: now().toISOString() }] : []
    this.save({ ...state, playing: [...others, ...mine] })
    return this.getMatchPlayers()
  }

  async getComments(): Promise<Comment[]> {
    const seeded = (commentsJson as Omit<Comment, 'at'>[]).map((c, i) => ({
      ...c,
      at: new Date(new Date(this.reportTime(c.matchId)).getTime() + (i % 3 + 1) * 40 * 60_000).toISOString(),
    }))
    const blocked = new Set(this.load().blocks ?? [])
    return [...seeded, ...(this.load().comments ?? [])].filter((c) => !blocked.has(c.userId) && this.startById.has(c.matchId))
  }

  async addComment(matchId: string, body: string) {
    const state = this.load()
    const comment: Comment = { id: newId('c'), matchId, userId: ME, body: body.trim().slice(0, 500), at: now().toISOString() }
    this.save({ ...state, comments: [...(state.comments ?? []), comment] })
    return this.getComments()
  }

  async deleteComment(id: string) {
    const state = this.load()
    this.save({ ...state, comments: (state.comments ?? []).filter((c) => c.id !== id) })
    return this.getComments()
  }

  async getCheers(): Promise<Cheer[]> {
    return this.load().cheers ?? []
  }

  async setCheer(matchId: string, toId: string, on: boolean) {
    const state = this.load()
    const others = (state.cheers ?? []).filter((c) => !(c.matchId === matchId && c.toId === toId))
    this.save({ ...state, cheers: on ? [...others, { matchId, fromId: ME, toId }] : others })
    return this.getCheers()
  }

  async getResultFlags(): Promise<ResultFlag[]> {
    return this.load().flags ?? []
  }

  async flagResult(matchId: string, home: number, away: number) {
    const state = this.load()
    const flags = [...(state.flags ?? []).filter((f) => f.matchId !== matchId), { matchId, userId: ME, home, away }]
    // In der Demo stimmt ein Teamkollege zu: Zwei gleiche Meldungen korrigieren das Resultat
    this.save({ ...state, flags: flags.filter((f) => f.matchId !== matchId), results: { ...state.results, [matchId]: { home, away } } })
  }

  async deleteReport(matchId: string) {
    const state = this.load()
    this.save({ ...state, reports: this.myReports(state).filter((r) => r.matchId !== matchId) })
    return this.getReports()
  }

  async getBlocks() {
    return this.load().blocks ?? []
  }

  async block(userId: string, on: boolean) {
    const state = this.load()
    const ids = new Set(state.blocks ?? [])
    if (on) ids.add(userId)
    else ids.delete(userId)
    this.save({ ...state, blocks: [...ids] })
    return [...ids]
  }

  async reportContent(_target: FlagTarget, _id: string, _reason?: string) {
    // In der Demo prüft niemand Meldungen
  }

  async updateProfile(input: { name?: string; avatar?: string | null }) {
    const state = this.load()
    this.save({ ...state, profile: { ...state.profile, ...input } })
  }

  async reset() {
    this.save(this.seed())
  }
}
