import type { Contest, FriendRequests, PotmVote, RosterSpot, SearchHit, Person, Cheer, Comment, FlagTarget, MatchPlayer, ResultFlag, CheckInPost, Meetup, TeamInvite, Applause, Attendance, Invitation, InvitationStatus, CheckIn, League, Match, MatchReport, MatchResult, Team, User, Venue } from '../domain/types'
import { invitationStatus } from '../domain/types'
import { addDays, dayKey, startOfWeek } from '../domain/dates'
import { now } from '../domain/clock'
import { findTeam } from '../domain/teamMatch'
import { normalize } from '../domain/ics'
import { calendarRows, knownTeam, planImport, type Directory } from '../domain/calendarImport'
import { readCalendarTeam } from '../domain/calendarTeam'
import { cantonAt, loadCantonShapes } from '../domain/geo'
import { parseCalendar } from '../domain/ics'
import { findSpot } from './hallLookup'
import { FREE_LEAGUE, type ContestInput, type CalendarImport, type CalendarResult, type DataSource, type FixtureInput, type FixtureResult, type OtherMatchInput, type ReportInput, type TeamInput, type TeamPatch, type PlaceInput, type VenueInput } from './source'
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
import contestsJson from './mock/contests.json'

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
  /** Abmachungen von Freunden, denen ich beigetreten bin: «organizer:match» */
  joinedMeetups?: string[]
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
  /** In der Demo entfernte Freunde */
  removedFriends?: string[]
  /** Personen, denen ich in der Demo folge */
  followed?: string[]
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
  /** Eigene Einträge; ohne Angabe gelten die Beispiele */
  contests?: Contest[]
  /** Was ich an Einträgen von Freunden getan habe */
  contestApplause?: string[]
  contestComments?: { contestId: string; id: string; body: string; at: string }[]
  leftContests?: string[]
  /** Kommentare der Beispieldaten, die ich gelöscht habe, gibt es nicht; nur eigene */
  cheers?: Cheer[]
  /** Wettkämpfe, die ich anfeuere */
  contestCheers?: { contestId: string; body?: string }[]
  flags?: ResultFlag[]
  /** Korrigierte Resultate nach Meldungen */
  results?: Record<string, MatchResult>
  blocks?: string[]
  /** Eigener Name und Foto in der Demo */
  profile?: { name?: string; avatar?: string | null }
  /** Kader, sobald ich ihn in der Demo verändert habe */
  roster?: RosterSpot[]
  spotFollows?: string[]
  potm?: PotmVote[]
  /** Angenommene und offene Anfragen der Demo */
  newFriends?: User[]
  requested?: string[]
  declined?: string[]
  /** Änderungen an Teams: Name, Farbe, Wappen */
  teamPatches?: Record<string, Partial<Team>>
}

/** Namen im Kader meines Demo-Teams, die noch kein Konto haben */
const DEMO_SPOTS: { name: string; number: number; position: string }[] = [
  { name: 'Nico Brunner', number: 7, position: 'Sturm' },
  { name: 'Marco Steiner', number: 11, position: 'Sturm' },
  { name: 'Lukas Gerber', number: 4, position: 'Verteidigung' },
  { name: 'Fabian Zürcher', number: 23, position: 'Verteidigung' },
  { name: 'Simon Keller', number: 1, position: 'Tor' },
  { name: 'David Huber', number: 15, position: 'Sturm' },
  { name: 'Yannick Moser', number: 9, position: 'Center' },
  { name: 'Andrin Weber', number: 19, position: 'Verteidigung' },
  { name: 'Joel Baumgartner', number: 30, position: 'Tor' },
  { name: 'Remo Fischer', number: 14, position: 'Center' },
]

/** Wer in der Demo eine Freundschaft anfragt */
/** Öffentliches Profil der Demo: vorgeschlagen, und man kann ihm folgen */
const DEMO_PUBLIC: User = { id: 'pascal', name: 'Pascal Roth', initials: 'PR', teamIds: [] }
const DEMO_REQUEST: User = { id: 'mia', name: 'Mia Graf', initials: 'MG', teamIds: ['volero'] }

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
        const next = { ...this.seed(), custom: state.custom, myTeamIds: state.myTeamIds, teamInvites: state.teamInvites, calendars: state.calendars, contests: state.contests, blocks: state.blocks, profile: state.profile }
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
  async getTeams(): Promise<Team[]> {
    const calendars = this.load().calendars ?? {}
    const patches = this.load().teamPatches ?? {}
    return [...(teamsJson as Team[]), ...this.custom().teams].map((t) => ({
      ...t,
      inviteCode: t.id,
      ...(t.id === 'pfanni' ? { createdBy: ME } : {}),
      ...(calendars[t.id] ? { calendarUrl: calendars[t.id] } : {}),
      ...patches[t.id],
    }))
  }

  /** Die Demo hat keinen Server: Der Auftrag entsteht gleich, geschrieben wird im Browser */
  async importCalendar({ teamId, sport, link = '', text, assigned }: CalendarImport): Promise<CalendarResult> {
    const events = parseCalendar(text)
    const info = readCalendarTeam(text, events)
    const teams = await this.getTeams()
    const dir: Directory = {
      leagues: await this.getLeagues(),
      teams,
      venues: await this.getVenues(),
      matches: (await this.getMatches()).map((m) => ({ ...m, start: new Date(m.start) })),
    }
    const shapes = events.some((e) => e.geo) ? await loadCantonShapes() : []
    const options = { assigned, cantonOf: (lat: number, lng: number) => cantonAt(lat, lng, shapes) }
    let team = teams.find((t) => t.id === teamId)
    let rows = calendarRows(events, info?.teamName ?? team?.name ?? '', dir, options)
    if (!team && info) team = knownTeam(info, sport, rows, dir, link)
    const open = [...new Set(rows.filter((r) => r.location && !r.geo && !assigned?.[r.location] && (!r.venue || r.venue.approx)).map((r) => r.location))]
    const spots = Object.fromEntries(await Promise.all(open.map(async (location) => [location, await findSpot(location)] as const)))
    rows = calendarRows(events, info?.teamName ?? team?.name ?? '', dir, { ...options, spots })
    const plan = planImport({ rows, team, info, sport, link, spots, at: new Date() }, dir)

    const venueIds = new Map<string, string>()
    for (const { key, ...venue } of plan.venues) venueIds.set(key, (await this.createVenue({ ...venue, kind: 'halle', approx: venue.approx || undefined })).id)
    for (const { id, ...spot } of plan.place) await this.placeVenue(id, spot)
    const idOf = (ref: string) => venueIds.get(ref) ?? ref
    const id = team?.id ?? (await this.createTeam({ ...plan.create!, venueId: plan.create!.venue ? idOf(plan.create!.venue) : null })).id
    await this.setMyTeam(id, true)
    const result = await this.addFixtures(
      id,
      plan.games.map((g) => ({ opponent: g.opponentName, home: g.home, start: g.start, venueId: idOf(g.venue), externalId: g.uid })),
    )
    const state = this.load()
    if (link) this.save({ ...state, calendars: { ...state.calendars, [id]: link } })
    return { teamId: id, ...result, halls: plan.venues.length }
  }

  async syncCalendars() {
    return { added: 0, moved: 0, failed: 0 }
  }

  async getUsers() {
    const state = this.load()
    const joined = (state.teamInvites ?? []).filter((i) => i.status === 'joined')
    const blocked = new Set([...(state.blocks ?? []), ...(state.removedFriends ?? [])])
    return [...(usersJson as User[]), ...(state.newFriends ?? []), ...(state.followed?.includes(DEMO_PUBLIC.id) ? [{ ...DEMO_PUBLIC, followed: true }] : [])].filter((u) => !blocked.has(u.id)).map((user) => {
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

  async placeVenue(venueId: string, { lat, lng, canton, city }: PlaceInput) {
    const state = this.load()
    const custom = this.custom(state)
    const venues = custom.venues.map((v) => {
      if (v.id !== venueId) return v
      const { approx: _, ...rest } = v
      return { ...rest, lat, lng, canton, city: v.city || city?.trim() || '' }
    })
    this.save({ ...state, custom: { ...custom, venues } })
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
      let opponent = findTeam(
        [...teams, ...newTeams].filter((t) => t.id !== teamId && t.leagueId === team.leagueId),
        fixture.opponent,
        true,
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
    // Beispielberichte kennen ihr Team nicht: Es ist das Team, in dem ich in der
    // Demo starte. So zählen sie richtig, auch wenn ich das Team verlasse.
    const seedTeams = (usersJson as User[]).find((u) => u.isMe)!.teamIds
    const matches = new Map((await this.getMatches()).map((m) => [m.id, m]))
    const mine = this.myReports(this.load()).map((r) => {
      const match = matches.get(r.matchId)
      const teamId = r.teamId ?? (match ? [match.awayTeamId, match.homeTeamId].find((id) => seedTeams.includes(id)) : undefined)
      return { userId: ME, ...r, ...(teamId ? { teamId } : {}) }
    })
    return [...friends, ...mine]
  }

  async getApplause(): Promise<Applause[]> {
    const friends = (applauseJson as Applause[]).filter((a) => a.userId !== ME)
    const mine = this.myApplause(this.load()).map((matchId) => ({ userId: ME, matchId }))
    return [...friends, ...mine]
  }

  async saveReport(matchId: string, input: ReportInput, at: Date) {
    const state = this.load()
    const mine = this.myReports(state)
    const others = mine.filter((r) => r.matchId !== matchId)
    // Das Team zum Bericht merken: die Seite des Spiels, auf der ich Mitglied bin
    const match = (await this.getMatches()).find((m) => m.id === matchId)
    const teamIds = (await this.getUsers()).find((u) => u.isMe)?.teamIds ?? []
    const own = match ? [match.homeTeamId, match.awayTeamId].filter((id) => teamIds.includes(id)) : []
    const teamId = own.length === 1 ? own[0] : mine.find((r) => r.matchId === matchId)?.teamId
    this.save({ ...state, reports: [...others, { matchId, at: at.toISOString(), ...input, ...(teamId ? { teamId } : {}) }] })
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
      status: invitationStatus(i.toUserId === ME ? state.answers?.[`${i.fromUserId}:${i.matchId}`] : i.status),
    }))
    const fromMe = (state.invites ?? []).map((i) => ({ fromUserId: ME, ...i }))
    const joined = (state.joinedMeetups ?? [])
      .map((key) => key.split(':'))
      .filter(([fromUserId, matchId]) => !toMe.some((i) => i.fromUserId === fromUserId && i.matchId === matchId && i.toUserId === ME))
      .map(([fromUserId, matchId]) => ({ fromUserId, toUserId: ME, matchId, status: 'going' as InvitationStatus }))
    return [...toMe, ...fromMe, ...joined]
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

  async answerInvitation(matchId: string, fromUserId: string, status: InvitationStatus) {
    const state = this.load()
    const answers = { ...state.answers, [`${fromUserId}:${matchId}`]: status }
    const ids = new Set(state.goingMatchIds)
    if (status === 'going') ids.add(matchId)
    else ids.delete(matchId)
    this.save({ ...state, answers, goingMatchIds: [...ids] })
    return this.getInvitations()
  }

  async joinMeetup(matchId: string, organizerId: string) {
    const state = this.load()
    const key = `${organizerId}:${matchId}`
    const joinedMeetups = [...new Set([...(state.joinedMeetups ?? []), key])]
    const answers = { ...state.answers, [key]: 'going' as const }
    const ids = new Set(state.goingMatchIds)
    ids.add(matchId)
    this.save({ ...state, joinedMeetups, answers, goingMatchIds: [...ids] })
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

  /** Beispiele: Tag und Zeit zählen ab heute */
  private seedContests(): Contest[] {
    return (contestsJson as unknown as (Omit<Contest, 'day' | 'at' | 'withIds' | 'applause' | 'comments'> & { daysAgo: number; withIds?: string[]; applause?: string[]; comments?: { userId: string; body: string }[] })[]).map(({ daysAgo, ...a }) => {
      // Angekündigte liegen in der Zukunft, geschrieben wurden sie gestern
      const at = addDays(now(), a.result ? -daysAgo : -1)
      return {
        ...a,
        day: dayKey(addDays(now(), -daysAgo)),
        at: at.toISOString(),
        withIds: a.withIds ?? [],
        applause: a.applause ?? [],
        comments: (a.comments ?? []).map((c, i) => ({ ...c, id: `${a.id}-c${i}`, at: at.toISOString() })),
      }
    })
  }

  private myContests(state: StoredState) {
    return state.contests ?? this.seedContests().filter((a) => a.userId === ME)
  }

  async getContests(): Promise<Contest[]> {
    const state = this.load()
    const friends = this.seedContests()
      .filter((a) => a.userId !== ME)
      .map((a) => ({
        ...a,
        withIds: state.leftContests?.includes(a.id) ? a.withIds.filter((id) => id !== ME) : a.withIds,
        applause: state.contestApplause?.includes(a.id) ? [...a.applause, ME] : a.applause,
        cheers: [...(a.cheers ?? []), ...(state.contestCheers ?? []).filter((c) => c.contestId === a.id).map((c) => ({ id: `mein-${a.id}`, userId: ME, body: c.body }))],
      }))
    const blocked = new Set(state.blocks ?? [])
    return [...friends, ...this.myContests(state)]
      .filter((a) => !blocked.has(a.userId))
      .map((a) => ({
        ...a,
        comments: [...a.comments, ...(state.contestComments ?? []).filter((c) => c.contestId === a.id).map(({ contestId: _, ...c }) => ({ ...c, userId: ME }))],
      }))
  }

  async saveContest({ id, ...input }: ContestInput, at: Date) {
    const state = this.load()
    const mine = this.myContests(state)
    const old = mine.find((a) => a.id === id)
    const contest: Contest = { ...input, id: id ?? newId('a'), userId: ME, at: old && !(input.result && !old.result) ? old.at : at.toISOString(), applause: old?.applause ?? [], comments: old?.comments ?? [], cheers: old?.cheers }
    this.save({ ...state, contests: [...mine.filter((a) => a.id !== id), contest] })
    return this.getContests()
  }

  async deleteContest(id: string) {
    const state = this.load()
    this.save({ ...state, contests: this.myContests(state).filter((a) => a.id !== id) })
    return this.getContests()
  }

  async leaveContest(id: string) {
    const state = this.load()
    this.save({ ...state, leftContests: [...(state.leftContests ?? []), id] })
    return this.getContests()
  }

  async applaudContest(id: string, on: boolean) {
    const state = this.load()
    const ids = new Set(state.contestApplause ?? [])
    if (on) ids.add(id)
    else ids.delete(id)
    this.save({ ...state, contestApplause: [...ids] })
    return this.getContests()
  }

  async commentContest(id: string, body: string) {
    const state = this.load()
    const comment = { contestId: id, id: newId('c'), body: body.trim().slice(0, 500), at: now().toISOString() }
    this.save({ ...state, contestComments: [...(state.contestComments ?? []), comment] })
    return this.getContests()
  }

  async deleteContestComment(commentId: string) {
    const state = this.load()
    this.save({ ...state, contestComments: (state.contestComments ?? []).filter((c) => c.id !== commentId) })
    return this.getContests()
  }

  async cheerContest(id: string, on: boolean, body?: string) {
    const state = this.load()
    const others = (state.contestCheers ?? []).filter((c) => c.contestId !== id)
    this.save({ ...state, contestCheers: on ? [...others, { contestId: id, body: body?.trim() || undefined }] : others })
    return this.getContests()
  }

  async deleteComment(id: string) {
    const state = this.load()
    this.save({ ...state, comments: (state.comments ?? []).filter((c) => c.id !== id) })
    return this.getComments()
  }

  async getCheers(): Promise<Cheer[]> {
    return this.load().cheers ?? []
  }

  async setCheer(matchId: string, toId: string, on: boolean, body?: string) {
    const state = this.load()
    const others = (state.cheers ?? []).filter((c) => !(c.matchId === matchId && c.toId === toId))
    this.save({ ...state, cheers: on ? [...others, { matchId, fromId: ME, toId, body: body?.trim() || undefined }] : others })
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

  private demoRoster(): RosterSpot[] {
    const users = usersJson as User[]
    const claimed = users.flatMap((u) =>
      u.teamIds.map((teamId): RosterSpot => ({
        id: `spot-${teamId}-${u.id}`,
        teamId,
        userId: u.id,
        name: u.name,
        number: u.isMe ? 8 : u.id === 'tim' ? 21 : undefined,
        position: u.isMe ? 'Center' : undefined,
        role: 'player',
      })),
    )
    const open = DEMO_SPOTS.map((spot, i): RosterSpot => ({ id: `spot-pfanni-${i}`, teamId: 'pfanni', userId: null, role: 'player', ...spot }))
    return [...claimed, ...open]
  }

  async getRoster() {
    const state = this.load()
    const base = state.roster ?? this.demoRoster()
    // Meine Teams aus dem Team-Bereich ergänzen
    const mine = state.myTeamIds ?? (usersJson as User[]).find((u) => u.isMe)!.teamIds
    const me = (await this.getUsers()).find((u) => u.isMe)!
    const extra = mine
      .filter((teamId) => !base.some((r) => r.teamId === teamId && r.userId === ME))
      .map((teamId): RosterSpot => ({ id: `spot-${teamId}-${ME}`, teamId, userId: ME, name: me.name, role: 'player' }))
    return [...base.filter((r) => r.userId !== ME || mine.includes(r.teamId)).map((r) => (r.userId === ME ? { ...r, name: me.name } : r)), ...extra]
  }

  private async saveRoster(next: RosterSpot[]) {
    const state = this.load()
    this.save({ ...state, roster: next })
    return this.getRoster()
  }

  async addSpot(teamId: string, spot: { name: string; number?: number; position?: string }) {
    return this.saveRoster([...(await this.getRoster()), { id: newId('spot'), teamId, userId: null, role: 'player', ...spot, name: spot.name.trim() }])
  }

  async updateSpot(id: string, patch: { name?: string; number?: number | null; position?: string | null }) {
    return this.saveRoster(
      (await this.getRoster()).map((r) =>
        r.id === id
          ? {
              ...r,
              ...(patch.name !== undefined ? { name: patch.name } : {}),
              ...(patch.number !== undefined ? { number: patch.number ?? undefined } : {}),
              ...(patch.position !== undefined ? { position: patch.position ?? undefined } : {}),
            }
          : r,
      ),
    )
  }

  async removeSpot(id: string) {
    return this.saveRoster((await this.getRoster()).filter((r) => r.id !== id))
  }

  async getSpotFollows() {
    return this.load().spotFollows ?? []
  }

  async followSpot(id: string, on: boolean) {
    const state = this.load()
    const list = new Set(state.spotFollows ?? [])
    if (on) list.add(id)
    else list.delete(id)
    this.save({ ...state, spotFollows: [...list] })
    return [...list]
  }

  async joinTeam(code: string, spotId?: string) {
    const teamId = code
    const roster = await this.getRoster()
    if (spotId && roster.some((r) => r.id === spotId && r.userId === null)) {
      await this.saveRoster(roster.filter((r) => !(r.teamId === teamId && r.userId === ME)).map((r) => (r.id === spotId ? { ...r, userId: ME } : r)))
    }
    await this.setMyTeam(teamId, true)
    return teamId
  }

  async updateTeam(teamId: string, patch: TeamPatch) {
    const state = this.load()
    const next: Partial<Team> = { ...state.teamPatches?.[teamId] }
    if (patch.name !== undefined) next.name = patch.name.trim()
    if (patch.label !== undefined) next.label = patch.label.trim() || undefined
    if (patch.color !== undefined) next.color = patch.color ?? undefined
    if (patch.crest !== undefined) next.crestUrl = patch.crest ?? undefined
    this.save({ ...state, teamPatches: { ...state.teamPatches, [teamId]: next } })
  }

  async getPotmVotes() {
    return this.load().potm ?? []
  }

  async votePotm(matchId: string, nomineeId: string | null) {
    const state = this.load()
    const votes = (state.potm ?? []).filter((v) => !(v.matchId === matchId && v.voterId === ME))
    if (nomineeId) votes.push({ matchId, voterId: ME, nomineeId })
    this.save({ ...state, potm: votes })
    return votes
  }

  async getFriendRequests(): Promise<FriendRequests> {
    const state = this.load()
    const handled = new Set([...(state.newFriends ?? []).map((u) => u.id), ...(state.declined ?? [])])
    return { incoming: handled.has(DEMO_REQUEST.id) ? [] : [DEMO_REQUEST], outgoing: state.requested ?? [] }
  }

  async requestFriend(userId: string) {
    const state = this.load()
    if (userId === DEMO_REQUEST.id) {
      await this.answerFriend(userId, true)
      return 'accepted' as const
    }
    this.save({ ...state, requested: [...new Set([...(state.requested ?? []), userId])] })
    return 'pending' as const
  }

  async removeFriend(userId: string) {
    const state = this.load()
    this.save({ ...state, removedFriends: [...new Set([...(state.removedFriends ?? []), userId])] })
  }

  async answerFriend(userId: string, accept: boolean) {
    const state = this.load()
    if (accept && userId === DEMO_REQUEST.id) this.save({ ...state, newFriends: [...(state.newFriends ?? []), DEMO_REQUEST] })
    else this.save({ ...state, declined: [...(state.declined ?? []), userId] })
  }

  async getSuggestions(): Promise<Person[]> {
    const state = this.load()
    if (state.followed?.includes(DEMO_PUBLIC.id)) return []
    const friends = (await this.getUsers()).filter((u) => !u.isMe)
    return friends.length ? [{ user: DEMO_PUBLIC, isPublic: true, mutualIds: friends.slice(0, 3).map((u) => u.id) }] : []
  }

  async getPerson(userId: string): Promise<Person | null> {
    if (userId === DEMO_REQUEST.id) return { user: DEMO_REQUEST, isPublic: false, mutualIds: [] }
    return (await this.getSuggestions()).find((p) => p.user.id === userId) ?? null
  }

  async follow(userId: string, on: boolean) {
    const state = this.load()
    this.save({ ...state, followed: [...(state.followed ?? []).filter((id) => id !== userId), ...(on ? [userId] : [])] })
  }

  async getFollowers(): Promise<User[]> {
    return []
  }

  async removeFollower() {}

  async search(query: string): Promise<SearchHit[]> {
    const q = normalize(query)
    if (q.length < 2) return []
    const users = await this.getUsers()
    const state = this.load()
    const people = [...users.filter((u) => !u.isMe), DEMO_REQUEST, DEMO_PUBLIC]
      .filter((u, i, all) => all.findIndex((v) => v.id === u.id) === i)
      .filter((u) => normalize(u.name).includes(q))
      .map((u): SearchHit => ({
        kind: 'person',
        id: u.id,
        title: u.name,
        status: users.some((f) => f.id === u.id && !f.followed) ? 'friend' : (state.requested ?? []).includes(u.id) ? 'requested' : u.id === DEMO_REQUEST.id ? 'incoming' : 'none',
      }))
    const leagues = await this.getLeagues()
    const me = users.find((u) => u.isMe)!
    const teams = (await this.getTeams())
      .filter((t) => !t.opponent && normalize(`${t.name} ${t.label ?? ''}`).includes(q))
      .slice(0, 15)
      .map((t): SearchHit => {
        const league = leagues.find((l) => l.id === t.leagueId)
        return { kind: 'team', id: t.id, title: [t.name, t.label].filter(Boolean).join(' '), subtitle: league?.name, sport: league?.sport, status: me.teamIds.includes(t.id) ? 'member' : 'none' }
      })
    return [...people.slice(0, 10), ...teams]
  }

  async createMatch(input: OtherMatchInput) {
    let own: Team | null = null
    if (input.newTeam) {
      const { name, sport } = input.newTeam
      const leagues = await this.getLeagues()
      own =
        (await this.getTeams()).find(
          (t) => t.guest && same(t.name, name) && leagues.find((l) => l.id === t.leagueId)?.sport === sport,
        ) ?? null
      if (!own) {
        const st = this.load()
        const c = this.custom(st)
        const known = leagues.find((l) => l.sport === sport && l.name === FREE_LEAGUE)
        const league: League = known ?? { id: newId('l'), sport, name: FREE_LEAGUE }
        own = { id: newId('t'), name: name.trim(), leagueId: league.id, venueId: null, custom: true, guest: true }
        this.save({ ...st, custom: { ...c, leagues: known ? c.leagues : [...c.leagues, league], teams: [...c.teams, own] } })
      }
      await this.setMyTeam(own.id, true)
    }
    const state = this.load()
    const custom = this.custom(state)
    const teams = await this.getTeams()
    const team = own ?? teams.find((t) => t.id === input.teamId)!
    let opponent = findTeam(teams.filter((t) => t.id !== team.id && t.leagueId === team.leagueId), input.opponent, true)
    const newTeams: Team[] = []
    if (!opponent) {
      opponent = { id: newId('t'), name: input.opponent.trim(), leagueId: team.leagueId, venueId: null, custom: true, opponent: true }
      newTeams.push(opponent)
    }
    const match: Match = {
      id: newId('m'),
      leagueId: team.leagueId,
      homeTeamId: input.home ? team.id : opponent.id,
      awayTeamId: input.home ? opponent.id : team.id,
      venueId: input.venueId,
      start: input.start,
      kind: input.kind,
      createdBy: ME,
    }
    this.save({ ...state, custom: { ...custom, teams: [...custom.teams, ...newTeams], matches: [...custom.matches, match] } })
    return match.id
  }

  async reset() {
    this.save(this.seed())
  }
}
