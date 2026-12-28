import { setLang } from '../i18n'
import type { SupabaseClient } from '@supabase/supabase-js'
import { breaksRules } from '../domain/rules'
import { dataUrlToBlob } from '../domain/photo'
import { CalendarError } from '../domain/calendarLink'
import { normalize } from '../domain/ics'
import { findTeam } from '../domain/teamMatch'
import type {
  Sport,
  Contest,
  Applause,
  Attendance,
  CheckIn,
  Invitation,
  League,
  Match,
  MatchReport,
  Team,
  TeamInvite,
  User,
  Venue,
  Meetup,
  CheckInPost,
  Cheer,
  Comment,
  FlagTarget,
  MatchPlayer,
  ResultFlag,
  FriendRequests,
  Person,
  PotmVote,
  RosterSpot,
  SearchHit,
  InvitationStatus,
} from '../domain/types'
import { FREE_LEAGUE, type ContestInput, type CalendarImport, type CalendarResult, type DataSource, type FixtureInput, type FixtureResult, type OtherMatchInput, type ReportInput, type TeamInput, type TeamPatch, type TeamPreview, type PlaceInput, type VenueInput } from './source'
import { invitationStatus } from '../domain/types'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** Wirft bei einem Fehler der Datenbank, damit er nicht still verschluckt wird */
/** `approx: false` aus der Datenbank fällt weg, wie in den Beispieldaten */
function tidyVenue(v: Venue & { created_by?: string | null }): Venue {
  const { approx, created_by, ...rest } = v
  return { ...rest, ...(approx ? { approx: true } : {}), ...(created_by ? { custom: true } : {}) }
}

/** Kommende Spiele eines Teams mit Kalender nimmt auch die Datenbank nur aus dem Kalender an */
function refuseLed(...sides: Team[]) {
  const led = sides.find((t) => t.calendarUrl)
  if (led) throw new CalendarError(`${[led.name, led.label].filter(Boolean).join(' ')} führt den Spielplan über den Kalender. Das Spiel erscheint, sobald es dort steht.`)
}

function rows<T = Row>({ data, error }: { data: unknown; error: { message: string } | null }): T[] {
  if (error) throw new Error(error.message)
  return (data ?? []) as T[]
}

const result = (r: Row) => (r.result_home != null && r.result_away != null ? { home: r.result_home, away: r.result_away, note: r.result_note ?? undefined } : undefined)

/** Daten aus Supabase für die angemeldete Person */
const PHOTOS = 'report-photos'

export class RemoteDataSource implements DataSource {
  constructor(
    private readonly db: SupabaseClient,
    private readonly me: string,
  ) {}

  async getVenues() {
    return rows<Venue>(await this.db.from('venues').select('id, name, city, canton, country, kind, lat, lng, approx, created_by').limit(10000)).map(tidyVenue)
  }

  async getLeagues() {
    // Anzeigename, falls gepflegt; sonst der Name aus dem Kalender
    return rows<League & { display_name: string | null }>(await this.db.from('leagues').select('id, sport, name, display_name')).map(
      ({ display_name, ...l }): League => ({ ...l, name: display_name || l.name }),
    )
  }

  async getTeams() {
    return rows(await this.db.from('teams').select('id, name, label, league_id, venue_id, created_by, calendar_url, calendar_name, calendar_synced_at, calendar_error, opponent, crest_url, color, invite_code, guest').limit(10000)).map(
      (t): Team => ({
        id: t.id,
        name: t.name,
        label: t.label ?? undefined,
        leagueId: t.league_id,
        venueId: t.venue_id,
        custom: t.created_by != null,
        calendarUrl: t.calendar_url ?? undefined,
        calendarName: t.calendar_name ?? undefined,
        calendarSyncedAt: t.calendar_synced_at ?? undefined,
        calendarFailed: Boolean(t.calendar_error) || undefined,
        opponent: t.opponent || undefined,
        crestUrl: t.crest_url ?? undefined,
        color: t.color ?? undefined,
        inviteCode: t.invite_code ?? undefined,
        createdBy: t.created_by ?? undefined,
        guest: t.guest || undefined,
      }),
    )
  }

  /** Ich und meine Freunde, mit den Teams, in denen sie spielen */
  async getUsers() {
    // Crew: Freunde und alle, die in einem meiner Teams spielen
    const [friendRows, followRows, myTeams, blocked] = await Promise.all([
      this.db.from('friendships').select('friend_id').eq('user_id', this.me).eq('status', 'accepted'),
      this.db.from('follows').select('followed_id').eq('follower_id', this.me),
      this.db.from('team_members').select('team_id').eq('user_id', this.me),
      this.getBlocks(),
    ])
    const teamIdsOfMine = rows(myTeams).map((t) => t.team_id as string)
    const mates = teamIdsOfMine.length
      ? rows(await this.db.from('team_members').select('user_id').in('team_id', teamIdsOfMine).not('user_id', 'is', null)).map((m) => m.user_id as string)
      : []
    const friendIds = new Set(rows(friendRows).map((f) => f.friend_id as string))
    const close = new Set([this.me, ...friendIds, ...mates])
    const ids = [...new Set([...close, ...rows(followRows).map((f) => f.followed_id as string)])].filter((id) => !blocked.includes(id))
    const [profiles, members] = await Promise.all([
      this.db.from('profiles').select('id, name, initials, avatar_url, lang, visibility').in('id', ids),
      this.db.from('team_members').select('team_id, user_id').in('user_id', ids),
    ])
    const teamIds = new Map<string, string[]>()
    for (const m of rows(members)) teamIds.set(m.user_id, [...(teamIds.get(m.user_id) ?? []), m.team_id])
    // Sprache der Oberfläche aus dem eigenen Profil
    setLang(rows(profiles).find((p) => p.id === this.me)?.lang)
    // Stellt jemand das Profil auf privat, ruht das Folgen
    return rows(profiles).filter((p) => close.has(p.id) || p.visibility === 'public').map(
      (p): User => ({
        id: p.id,
        name: p.name,
        initials: p.initials,
        teamIds: teamIds.get(p.id) ?? [],
        isMe: p.id === this.me || undefined,
        avatarUrl: p.avatar_url ?? undefined,
        viaTeam: (p.id !== this.me && close.has(p.id) && !friendIds.has(p.id)) || undefined,
        followed: !close.has(p.id) || undefined,
      }),
    )
  }

  async getMatches() {
    // Die Datenschnittstelle liefert höchstens 1000 Zeilen pro Abfrage
    const all: Match[] = []
    for (let from = 0; ; from += 1000) {
      const page = rows(
        await this.db
          .from('matches')
          .select('id, league_id, home_team_id, away_team_id, venue_id, start_at, result_home, result_away, result_note, external_id, result_by, result_status, kind, created_by')
          .order('start_at')
          .range(from, from + 999),
      )
      all.push(
        ...page.map((m) => ({
          id: m.id,
          leagueId: m.league_id,
          homeTeamId: m.home_team_id,
          awayTeamId: m.away_team_id,
          venueId: m.venue_id,
          start: new Date(m.start_at).toISOString(),
          result: result(m),
          externalId: m.external_id ?? undefined,
          resultBy: m.result_by ?? undefined,
          resultStatus: m.result_status,
          kind: m.kind && m.kind !== 'league' ? m.kind : undefined,
          createdBy: m.created_by ?? undefined,
        })),
      )
      if (page.length < 1000) return all
    }
  }

  async getAttendances() {
    return rows(await this.db.from('attendances').select('user_id, match_id')).map((a): Attendance => ({ userId: a.user_id, matchId: a.match_id }))
  }

  async getCheckIns() {
    const list = rows(await this.db.from('check_ins').select('user_id, match_id, at, note, photo_path'))
    const urls = await this.signedPhotos(list.flatMap((c) => (c.photo_path ? [c.photo_path as string] : [])))
    return list.map(
      (c): CheckIn => ({
        userId: c.user_id,
        matchId: c.match_id,
        at: new Date(c.at).toISOString(),
        note: c.note ?? undefined,
        photo: urls.get(c.photo_path),
      }),
    )
  }

  /** Fotos liegen privat; die Adressen gelten eine Stunde */
  private async signedPhotos(paths: string[]) {
    const signed = paths.length ? ((await this.db.storage.from(PHOTOS).createSignedUrls(paths, 3600)).data ?? []) : []
    return new Map(signed.flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl] as const] : [])))
  }

  /** Neues Foto hochladen, bestehendes behalten oder entfernen; liefert den Pfad */
  private async storePhoto(path: string, photo: string | undefined) {
    if (photo?.startsWith('data:')) {
      const { error } = await this.db.storage.from(PHOTOS).upload(path, await dataUrlToBlob(photo), { contentType: 'image/jpeg', upsert: true })
      if (error) throw error
    } else if (!photo) await this.db.storage.from(PHOTOS).remove([path])
    return photo ? path : null
  }

  async getReports() {
    const list = rows(await this.db.rpc('crew_reports'))
    // Ohne Freundschaft fehlen Notiz und Foto, das lässt schon die Datenbank weg
    const urls = await this.signedPhotos(list.flatMap((r) => (r.photo_path ? [r.photo_path as string] : [])))
    return list.map(
      (r): MatchReport => ({
        userId: r.user_id,
        matchId: r.match_id,
        at: new Date(r.at).toISOString(),
        stats: r.stats,
        teamId: r.team_id ?? undefined,
        note: r.note ?? undefined,
        photo: urls.get(r.photo_path),
        result: result(r),
      }),
    )
  }

  async getApplause() {
    return rows(await this.db.from('applause').select('user_id, match_id')).map((a): Applause => ({ userId: a.user_id, matchId: a.match_id }))
  }

  async getInvitations() {
    return rows(await this.db.from('invitations').select('*')).map(
      (i): Invitation => ({ fromUserId: i.from_user_id, toUserId: i.to_user_id, matchId: i.match_id, status: invitationStatus(i.status) }),
    )
  }

  async getTeamInvites() {
    return rows(await this.db.from('team_invites').select('*')).map(
      (i): TeamInvite => ({ teamId: i.team_id, fromUserId: i.from_user_id, toUserId: i.to_user_id, status: i.status }),
    )
  }

  async setAttendance(matchId: string, going: boolean) {
    if (going) rows(await this.db.from('attendances').upsert({ user_id: this.me, match_id: matchId }, { ignoreDuplicates: true }))
    else rows(await this.db.from('attendances').delete().eq('user_id', this.me).eq('match_id', matchId))
    return this.getAttendances()
  }

  async checkIn(matchId: string, at: Date, post?: CheckInPost) {
    rows(await this.db.from('check_ins').upsert({ user_id: this.me, match_id: matchId, at: at.toISOString() }, { ignoreDuplicates: true }))
    if (post) {
      const photo_path = await this.storePhoto(`${this.me}/fan-${matchId}.jpg`, post.photo)
      rows(await this.db.from('check_ins').update({ note: post.note?.trim() || null, photo_path }).eq('user_id', this.me).eq('match_id', matchId))
    }
    return this.getCheckIns()
  }

  async saveReport(matchId: string, input: ReportInput, at: Date) {
    const path = `${this.me}/${matchId}.jpg`
    await this.storePhoto(path, input.photo)
    // Das Team zum Bericht merken: die Seite des Spiels, auf der ich Mitglied bin
    const [match, mine] = await Promise.all([
      this.db.from('matches').select('home_team_id, away_team_id').eq('id', matchId).maybeSingle(),
      this.db.from('team_members').select('team_id').eq('user_id', this.me),
    ])
    const sides = match.data ? [match.data.home_team_id as string, match.data.away_team_id as string] : []
    const own = sides.filter((id) => (mine.data ?? []).some((m) => m.team_id === id))
    rows(
      await this.db.from('reports').upsert({
        user_id: this.me,
        match_id: matchId,
        ...(own.length === 1 ? { team_id: own[0] } : {}),
        at: at.toISOString(),
        stats: input.stats,
        note: input.note ?? null,
        photo_path: input.photo ? path : null,
        result_home: input.result?.home ?? null,
        result_away: input.result?.away ?? null,
        result_note: input.result?.note ?? null,
        deleted_at: null,
      }),
    )
    return this.getReports()
  }

  async setApplause(matchId: string, on: boolean) {
    if (on) rows(await this.db.from('applause').upsert({ user_id: this.me, match_id: matchId }, { ignoreDuplicates: true }))
    else rows(await this.db.from('applause').delete().eq('user_id', this.me).eq('match_id', matchId))
    return this.getApplause()
  }

  async getMeetups() {
    return rows(await this.db.from('meetups').select('from_user_id, match_id, note')).map(
      (m): Meetup => ({ fromUserId: m.from_user_id, matchId: m.match_id, note: m.note ?? undefined }),
    )
  }

  async setMeetupNote(matchId: string, note: string) {
    rows(await this.db.from('meetups').upsert({ from_user_id: this.me, match_id: matchId, note: note.trim() || null }))
    return this.getMeetups()
  }

  async invite(matchId: string, userIds: string[]) {
    const invites = userIds.map((to) => ({ from_user_id: this.me, to_user_id: to, match_id: matchId }))
    rows(await this.db.from('invitations').upsert(invites, { ignoreDuplicates: true }))
    return this.getInvitations()
  }

  async joinMeetup(matchId: string, organizerId: string) {
    const { error } = await this.db.rpc('join_meetup', { organizer: organizerId, match: matchId })
    if (error) throw error
    return this.getInvitations()
  }

  async answerInvitation(matchId: string, fromUserId: string, status: InvitationStatus) {
    const going = status === 'going'
    rows(
      await this.db
        .from('invitations')
        .update({ status })
        .eq('from_user_id', fromUserId)
        .eq('to_user_id', this.me)
        .eq('match_id', matchId),
    )
    await this.setAttendance(matchId, going)
    return this.getInvitations()
  }

  async createVenue(input: VenueInput) {
    return tidyVenue(
      rows<Venue>(await this.db.from('venues').insert({ ...input, approx: input.approx ?? false, created_by: this.me }).select('id, name, city, canton, country, kind, lat, lng, approx, created_by'))[0],
    )
  }

  async placeVenue(venueId: string, { lat, lng, canton, city }: PlaceInput) {
    rows(await this.db.rpc('place_venue', { venue: venueId, at_lat: lat, at_lng: lng, in_canton: canton, in_city: city ?? null }))
  }

  async createTeam(input: TeamInput) {
    const known = (await this.getLeagues()).find((l) => l.sport === input.sport && normalize(l.name) === normalize(input.league))
    const league =
      known ?? rows<League>(await this.db.from('leagues').insert({ sport: input.sport, name: input.league.trim(), created_by: this.me }).select('id, sport, name'))[0]
    const team = rows(
      await this.db
        .from('teams')
        .insert({ name: input.name.trim(), label: input.label?.trim() || null, league_id: league.id, venue_id: input.venueId, created_by: this.me })
        .select('id, name, label, league_id, venue_id'),
    )[0]
    return { id: team.id, name: team.name, label: team.label ?? undefined, leagueId: team.league_id, venueId: team.venue_id, custom: true }
  }

  async setMyTeam(teamId: string, member: boolean) {
    if (member) rows(await this.db.from('team_members').upsert({ team_id: teamId, user_id: this.me }, { onConflict: 'team_id,user_id', ignoreDuplicates: true }))
    else rows(await this.db.from('team_members').delete().eq('team_id', teamId).eq('user_id', this.me))
  }

  /** Kalender holt und schreibt der Server (supabase/functions/calendar) */
  private async calendar<T>(body: Row): Promise<T> {
    const { data, error } = await this.db.functions.invoke('calendar', { body })
    if (error) throw new Error(error.message)
    if (data?.error) throw new CalendarError(data.error)
    return data as T
  }

  async importCalendar({ link, text, ...input }: CalendarImport) {
    return this.calendar<CalendarResult>({ action: 'import', ...input, ...(link ? { link } : { text }) })
  }

  async syncCalendars(teams: string[], now = false) {
    return this.calendar<{ added: number; moved: number; failed: number }>({ action: 'sync', teams, now })
  }

  async addFixtures(teamId: string, fixtures: FixtureInput[]): Promise<FixtureResult> {
    const teams = await this.getTeams()
    const team = teams.find((t) => t.id === teamId)!
    const existing = rows(await this.db.from('matches').select('start_at').or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`)).map((m) =>
      new Date(m.start_at).getTime(),
    )
    const taken = new Set(existing)
    const newTeams: Row[] = []
    const candidates = teams.filter((t) => t.id !== teamId && t.leagueId === team.leagueId)
    const matches: Row[] = []
    for (const fixture of fixtures) {
      const time = new Date(fixture.start).getTime()
      // Dasselbe Team zur selben Zeit: Das Spiel ist schon erfasst
      if (taken.has(time)) continue
      taken.add(time)
      let opponent = findTeam(candidates, fixture.opponent, true)
      if (!opponent) {
        const row = { id: crypto.randomUUID(), name: fixture.opponent.trim(), league_id: team.leagueId, created_by: this.me, opponent: true }
        newTeams.push(row)
        opponent = { id: row.id, name: row.name, leagueId: row.league_id, venueId: null, opponent: true }
        candidates.push(opponent)
      }
      if (time > Date.now()) refuseLed(team, opponent)
      matches.push({
        league_id: team.leagueId,
        home_team_id: fixture.home ? teamId : opponent.id,
        away_team_id: fixture.home ? opponent.id : teamId,
        venue_id: fixture.venueId,
        start_at: fixture.start,
        created_by: this.me,
      })
    }
    if (newTeams.length) rows(await this.db.from('teams').insert(newTeams))
    if (matches.length) rows(await this.db.from('matches').insert(matches))
    return { added: matches.length, moved: 0 }
  }

  async inviteToTeam(teamId: string, userIds: string[]) {
    const invites = userIds.map((to) => ({ team_id: teamId, from_user_id: this.me, to_user_id: to }))
    rows(await this.db.from('team_invites').upsert(invites, { ignoreDuplicates: true }))
    return this.getTeamInvites()
  }

  async answerTeamInvite(teamId: string, join: boolean) {
    rows(await this.db.from('team_invites').update({ status: join ? 'joined' : 'declined' }).eq('team_id', teamId).eq('to_user_id', this.me))
    if (join) await this.setMyTeam(teamId, true)
  }

  async getProfile(userId: string) {
    const found = rows(await this.db.from('profiles').select('id, name, initials').eq('id', userId))[0]
    return found ? { id: found.id, name: found.name, initials: found.initials, teamIds: [] } : null
  }

  async getMatchPlayers() {
    return rows(await this.db.from('match_players').select('*')).map(
      (p): MatchPlayer => ({ userId: p.user_id, matchId: p.match_id, teamId: p.team_id ?? undefined, status: p.status, at: p.announced_at }),
    )
  }

  async setPlaying(matchId: string, teamId: string | null, plays: boolean) {
    if (plays) rows(await this.db.from('match_players').upsert({ user_id: this.me, match_id: matchId, team_id: teamId, status: 'plays', announced_at: new Date().toISOString() }))
    else rows(await this.db.from('match_players').delete().eq('user_id', this.me).eq('match_id', matchId))
    return this.getMatchPlayers()
  }

  async getComments() {
    return rows(await this.db.from('comments').select('id, match_id, author_id, body, created_at').order('created_at')).map(
      (c): Comment => ({ id: c.id, matchId: c.match_id, userId: c.author_id, body: c.body, at: c.created_at }),
    )
  }

  async addComment(matchId: string, body: string) {
    rows(await this.db.from('comments').insert({ match_id: matchId, author_id: this.me, body: body.trim().slice(0, 500) }))
    return this.getComments()
  }

  async getContests() {
    const list = rows(await this.db.rpc('crew_contests'))
    const urls = await this.signedPhotos(list.flatMap((a) => (a.photo_path ? [a.photo_path as string] : [])))
    return list.map(
      (a): Contest => ({
        id: a.id,
        userId: a.user_id,
        sport: a.sport,
        event: a.event,
        day: a.day,
        at: new Date(a.at).toISOString(),
        start: a.start_time ?? undefined,
        result: a.result ?? undefined,
        note: a.note ?? undefined,
        photo: urls.get(a.photo_path),
        withIds: a.companions,
        applause: a.applause,
        comments: (a.comments as Row[]).map((c) => ({ id: c.id, userId: c.user_id, body: c.body, at: c.at })),
        cheers: ((a.cheers ?? []) as Row[]).map((c) => ({ id: c.id, userId: c.user_id, body: c.body ?? undefined })),
      }),
    )
  }

  async saveContest(input: ContestInput) {
    const id = input.id ?? crypto.randomUUID()
    const path = `${this.me}/sport-${id}.jpg`
    const photo = input.photo || input.id ? await this.storePhoto(path, input.photo) : null
    try {
      rows(
        await this.db.rpc('save_contest', {
          contest: id,
          in_sport: input.sport,
          in_event: input.event,
          in_day: input.day,
          in_result: input.result ?? null,
          in_note: input.note ?? null,
          in_photo: photo,
          in_with: input.withIds,
          in_time: input.start ?? null,
        }),
      )
    } catch (error) {
      // Der Wortfilter hat abgelehnt: Es gibt keinen Eintrag, also auch kein Foto
      if (!input.id && photo && breaksRules(error)) await this.storePhoto(path, undefined)
      throw error
    }
    return this.getContests()
  }

  async deleteContest(id: string) {
    rows(await this.db.rpc('delete_contest', { contest: id }))
    await this.db.storage.from(PHOTOS).remove([`${this.me}/sport-${id}.jpg`])
    return this.getContests()
  }

  async leaveContest(id: string) {
    rows(await this.db.rpc('leave_contest', { contest: id }))
    return this.getContests()
  }

  async applaudContest(id: string, on: boolean) {
    rows(await this.db.rpc('applaud_contest', { contest: id, applaud: on }))
    return this.getContests()
  }

  async commentContest(id: string, body: string) {
    rows(await this.db.rpc('comment_contest', { contest: id, in_body: body.trim().slice(0, 500) }))
    return this.getContests()
  }

  async deleteContestComment(commentId: string) {
    rows(await this.db.rpc('delete_contest_comment', { comment: commentId }))
    return this.getContests()
  }

  async cheerContest(id: string, on: boolean, body?: string) {
    rows(await this.db.rpc('cheer_contest', { contest: id, cheer: on, in_body: body?.trim().slice(0, 80) || null }))
    return this.getContests()
  }

  async deleteComment(id: string) {
    rows(await this.db.from('comments').update({ deleted_at: new Date().toISOString() }).eq('id', id).eq('author_id', this.me))
    return this.getComments()
  }

  async getCheers() {
    const [cheers, lines] = await Promise.all([this.db.from('cheers').select('*'), this.db.rpc('cheer_lines')])
    const words = new Map(rows(lines).map((w) => [`${w.match_id}:${w.from_id}:${w.to_id}`, w]))
    return rows(cheers).map((c): Cheer => {
      const line = words.get(`${c.match_id}:${c.from_id}:${c.to_id}`)
      return { matchId: c.match_id, fromId: c.from_id, toId: c.to_id, id: line?.id, body: line?.body }
    })
  }

  async setCheer(matchId: string, toId: string, on: boolean, body?: string) {
    rows(await this.db.rpc('cheer_player', { in_match: matchId, in_to: toId, cheer: on, in_body: body?.trim().slice(0, 80) || null }))
    return this.getCheers()
  }

  async getResultFlags() {
    return rows(await this.db.from('result_flags').select('*')).map(
      (f): ResultFlag => ({ matchId: f.match_id, userId: f.user_id, home: f.home, away: f.away }),
    )
  }

  async flagResult(matchId: string, home: number, away: number) {
    rows(await this.db.from('result_flags').upsert({ match_id: matchId, user_id: this.me, home, away, created_at: new Date().toISOString() }))
  }

  async deleteReport(matchId: string) {
    rows(await this.db.from('reports').update({ deleted_at: new Date().toISOString() }).eq('user_id', this.me).eq('match_id', matchId))
    await this.db.storage.from(PHOTOS).remove([`${this.me}/${matchId}.jpg`])
    return this.getReports()
  }

  async getBlocks() {
    return rows(await this.db.from('blocks').select('blocked_id').eq('blocker_id', this.me)).map((b) => b.blocked_id as string)
  }

  async block(userId: string, on: boolean) {
    if (on) rows(await this.db.from('blocks').upsert({ blocker_id: this.me, blocked_id: userId }, { ignoreDuplicates: true }))
    else rows(await this.db.from('blocks').delete().eq('blocker_id', this.me).eq('blocked_id', userId))
    return this.getBlocks()
  }

  async reportContent(target: FlagTarget, id: string, reason?: string) {
    rows(await this.db.from('content_flags').insert({ reporter_id: this.me, target_type: target, target_id: id, reason: reason?.trim() || null }))
  }

  async updateProfile(input: { name?: string; avatar?: string | null }) {
    const patch: Row = {}
    if (input.name !== undefined) {
      const name = input.name.trim()
      const [first = '', second = ''] = name.split(/\s+/)
      patch.name = name
      patch.initials = (first.slice(0, 1) + (second.slice(0, 1) || first.slice(1, 2))).toUpperCase()
    }
    if (input.avatar !== undefined) {
      const path = `${this.me}/avatar.jpg`
      if (input.avatar?.startsWith('data:')) {
        const { error } = await this.db.storage.from('avatars').upload(path, await dataUrlToBlob(input.avatar), { contentType: 'image/jpeg', upsert: true })
        if (error) throw error
        // Neue Adresse, damit Browser das alte Bild nicht aus dem Zwischenspeicher zeigen
        patch.avatar_url = `${this.db.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
      } else if (input.avatar === null) {
        await this.db.storage.from('avatars').remove([path])
        patch.avatar_url = null
      }
    }
    if (Object.keys(patch).length) rows(await this.db.from('profiles').update(patch).eq('id', this.me))
  }

  async sendFeedback(body: string, screen: string) {
    const { error } = await this.db.from('feedback').insert({ body: body.trim().slice(0, 1000), screen: screen.slice(0, 40) })
    if (error) throw new Error(error.message)
  }

  async markUsageDay() {
    const { error } = await this.db.from('usage_days').insert({})
    // Schon gemeldet (gleicher Tag) ist kein Fehler
    if (error && error.code !== '23505') throw new Error(error.message)
  }

  async getInviteCode() {
    const { data, error } = await this.db.rpc('my_invite_code')
    if (error) throw new Error(error.message)
    return data as string
  }

  async calendarFeedToken(renew = false) {
    const { data, error } = await this.db.rpc('my_calendar_token', { renew })
    if (error) throw new Error(error.message)
    return data as string
  }

  async acceptInvite(code: string) {
    const { data, error } = await this.db.rpc('accept_invite', { code })
    if (error) throw new Error(error.message)
    return data as string
  }

  async deleteAccount() {
    // Fotos liegen ausserhalb der Tabellen und gehen nicht von selbst mit
    for (;;) {
      const { data, error } = await this.db.storage.from(PHOTOS).list(this.me, { limit: 100 })
      if (error) throw error
      if (!data.length) break
      const gone = await this.db.storage.from(PHOTOS).remove(data.map((f) => `${this.me}/${f.name}`))
      if (gone.error || !gone.data?.length) throw new Error('Fotos nicht gelöscht')
    }
    const avatar = await this.db.storage.from('avatars').remove([`${this.me}/avatar.jpg`])
    if (avatar.error) throw avatar.error
    const { error } = await this.db.rpc('delete_my_account')
    if (error) throw new Error(error.message)
  }

  async getRoster() {
    const list = rows(await this.db.from('team_members').select('id, team_id, user_id, role, number, position, display_name').limit(10000))
    const ids = [...new Set(list.flatMap((m) => (m.user_id ? [m.user_id as string] : [])))]
    const names = new Map<string, string>()
    for (let i = 0; i < ids.length; i += 200) {
      for (const p of rows(await this.db.from('profiles').select('id, name').in('id', ids.slice(i, i + 200)))) names.set(p.id, p.name)
    }
    return list.map(
      (m): RosterSpot => ({
        id: m.id,
        teamId: m.team_id,
        userId: m.user_id ?? null,
        name: (m.user_id && names.get(m.user_id)) || m.display_name || '',
        number: m.number ?? undefined,
        position: m.position ?? undefined,
        role: m.role,
      }),
    )
  }

  async addSpot(teamId: string, spot: { name: string; number?: number; position?: string }) {
    rows(await this.db.from('team_members').insert({ team_id: teamId, user_id: null, display_name: spot.name.trim(), number: spot.number ?? null, position: spot.position ?? null }))
    return this.getRoster()
  }

  async updateSpot(id: string, patch: { name?: string; number?: number | null; position?: string | null }) {
    const row: Row = {}
    if (patch.name !== undefined) row.display_name = patch.name.trim()
    if (patch.number !== undefined) row.number = patch.number
    if (patch.position !== undefined) row.position = patch.position
    rows(await this.db.from('team_members').update(row).eq('id', id))
    return this.getRoster()
  }

  async removeSpot(id: string) {
    rows(await this.db.from('team_members').delete().eq('id', id))
    return this.getRoster()
  }

  async getSpotFollows() {
    return rows(await this.db.from('spot_follows').select('spot_id').eq('user_id', this.me)).map((f) => f.spot_id as string)
  }

  async followSpot(id: string, on: boolean) {
    if (on) rows(await this.db.from('spot_follows').upsert({ spot_id: id, user_id: this.me }, { ignoreDuplicates: true }))
    else rows(await this.db.from('spot_follows').delete().eq('spot_id', id).eq('user_id', this.me))
    return this.getSpotFollows()
  }

  async joinTeam(code: string, spotId?: string) {
    const { data, error } = await this.db.rpc('join_team', { code, spot: spotId ?? null })
    if (error) throw new Error(error.message)
    return data as string
  }

  async teamPreview(code: string): Promise<TeamPreview | null> {
    const row = rows(await this.db.rpc('team_preview', { code }))[0]
    if (!row) return null
    return {
      teamId: row.team_id,
      name: row.name,
      label: row.label ?? undefined,
      league: row.league,
      sport: row.sport,
      crestUrl: row.crest_url ?? undefined,
      color: row.color ?? undefined,
      roster: row.roster,
      claimed: row.claimed,
    }
  }

  async updateTeam(teamId: string, patch: TeamPatch) {
    const row: Row = {}
    if (patch.name !== undefined) row.name = patch.name.trim()
    if (patch.label !== undefined) row.label = patch.label.trim() || null
    if (patch.color !== undefined) row.color = patch.color
    if (patch.crest !== undefined) {
      const path = `${teamId}/crest.png`
      if (patch.crest?.startsWith('data:')) {
        const blob = await dataUrlToBlob(patch.crest)
        const { error } = await this.db.storage.from('team-crests').upload(path, blob, { contentType: 'image/png', upsert: true })
        if (error) throw error
        row.crest_url = `${this.db.storage.from('team-crests').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
      } else if (patch.crest === null) {
        await this.db.storage.from('team-crests').remove([path])
        row.crest_url = null
      }
    }
    if (Object.keys(row).length) rows(await this.db.from('teams').update(row).eq('id', teamId))
  }

  async getPotmVotes() {
    return rows(await this.db.from('potm_votes').select('match_id, voter_id, nominee_id')).map(
      (v): PotmVote => ({ matchId: v.match_id, voterId: v.voter_id, nomineeId: v.nominee_id }),
    )
  }

  async votePotm(matchId: string, nomineeId: string | null) {
    rows(await this.db.from('potm_votes').delete().eq('match_id', matchId).eq('voter_id', this.me))
    if (nomineeId) rows(await this.db.from('potm_votes').insert({ match_id: matchId, voter_id: this.me, nominee_id: nomineeId }))
    return this.getPotmVotes()
  }

  async getFriendRequests(): Promise<FriendRequests> {
    const [incoming, outgoing] = await Promise.all([
      this.db.from('friendships').select('user_id').eq('friend_id', this.me).eq('status', 'pending'),
      this.db.from('friendships').select('friend_id').eq('user_id', this.me).eq('status', 'pending'),
    ])
    const ids = rows(incoming).map((r) => r.user_id as string)
    const profiles = ids.length ? rows(await this.db.from('profiles').select('id, name, initials, avatar_url').in('id', ids)) : []
    return {
      incoming: profiles.map((p): User => ({ id: p.id, name: p.name, initials: p.initials, teamIds: [], avatarUrl: p.avatar_url ?? undefined })),
      outgoing: rows(outgoing).map((r) => r.friend_id as string),
    }
  }

  async requestFriend(userId: string) {
    const { data, error } = await this.db.rpc('request_friend', { other: userId })
    if (error) throw new Error(error.message)
    return data as 'pending' | 'accepted'
  }

  async answerFriend(userId: string, accept: boolean) {
    rows(await this.db.rpc('answer_friend', { other: userId, accept }))
  }

  async removeFriend(userId: string) {
    rows(
      await this.db
        .from('friendships')
        .delete()
        .or(`and(user_id.eq.${this.me},friend_id.eq.${userId}),and(user_id.eq.${userId},friend_id.eq.${this.me})`),
    )
  }

  /** Karten aus der Datenbank, dazu die Teams der Personen */
  private async people(cards: { id: string; name: string; initials: string; avatar_url: string | null; is_public: boolean; mutual_ids: string[] }[]) {
    const members = cards.length ? rows(await this.db.from('team_members').select('team_id, user_id').in('user_id', cards.map((c) => c.id))) : []
    return cards.map((c): Person => ({
      user: { id: c.id, name: c.name, initials: c.initials, avatarUrl: c.avatar_url ?? undefined, teamIds: members.filter((m) => m.user_id === c.id).map((m) => m.team_id as string) },
      isPublic: c.is_public,
      mutualIds: c.mutual_ids,
    }))
  }

  async getSuggestions() {
    return this.people(rows(await this.db.rpc('friend_suggestions')))
  }

  async getPerson(userId: string) {
    return (await this.people(rows(await this.db.rpc('person_card', { other: userId }))))[0] ?? null
  }

  async follow(userId: string, on: boolean) {
    if (on) {
      const { error } = await this.db.rpc('follow', { other: userId })
      if (error) throw error
    } else rows(await this.db.from('follows').delete().eq('follower_id', this.me).eq('followed_id', userId))
  }

  async getFollowers() {
    const ids = rows(await this.db.from('follows').select('follower_id').eq('followed_id', this.me)).map((f) => f.follower_id as string)
    if (!ids.length) return []
    const profiles = rows(await this.db.from('profiles').select('id, name, initials, avatar_url, visibility').in('id', [this.me, ...ids]))
    // Mit privatem Profil sieht niemand mehr etwas, der mir folgt
    if (profiles.find((p) => p.id === this.me)?.visibility !== 'public') return []
    return profiles.filter((p) => p.id !== this.me).map((p): User => ({ id: p.id, name: p.name, initials: p.initials, teamIds: [], avatarUrl: p.avatar_url ?? undefined }))
  }

  async removeFollower(userId: string) {
    rows(await this.db.from('follows').delete().eq('follower_id', userId).eq('followed_id', this.me))
  }

  async search(query: string) {
    return rows(await this.db.rpc('search', { q: query })).map(
      (h): SearchHit => ({ kind: h.kind, id: h.id, title: h.title, subtitle: h.subtitle ?? undefined, sport: h.sport ?? undefined, status: h.status }),
    )
  }

  /** Gast-Team finden oder anlegen und selbst beitreten */
  private async guestTeam(name: string, sport: Sport): Promise<Team> {
    const leagues = await this.getLeagues()
    const teams = await this.getTeams()
    const sportOf = (t: Team) => leagues.find((l) => l.id === t.leagueId)?.sport
    let team = teams.find((t) => t.guest && t.createdBy === this.me && sportOf(t) === sport && normalize(t.name) === normalize(name))
    if (!team) {
      const league =
        leagues.find((l) => l.sport === sport && l.name === FREE_LEAGUE) ??
        rows<League>(await this.db.from('leagues').insert({ sport, name: FREE_LEAGUE, created_by: this.me }).select('id, sport, name'))[0]
      const row = rows(
        await this.db.from('teams').insert({ name: name.trim(), league_id: league.id, created_by: this.me, guest: true }).select('id, name, league_id'),
      )[0]
      team = { id: row.id, name: row.name, leagueId: row.league_id, venueId: null, custom: true, guest: true }
    }
    await this.setMyTeam(team.id, true)
    return team
  }

  async createMatch(input: OtherMatchInput) {
    const own = input.newTeam ? await this.guestTeam(input.newTeam.name, input.newTeam.sport) : null
    const teams = await this.getTeams()
    const team = own ?? teams.find((t) => t.id === input.teamId)!
    let opponent = findTeam(teams.filter((t) => t.id !== team.id && t.leagueId === team.leagueId), input.opponent, true)
    if (!opponent) {
      const id = crypto.randomUUID()
      rows(await this.db.from('teams').insert({ id, name: input.opponent.trim(), league_id: team.leagueId, created_by: this.me, opponent: true }))
      opponent = { id, name: input.opponent.trim(), leagueId: team.leagueId, venueId: null }
    }
    if (new Date(input.start) > new Date()) refuseLed(team, opponent)
    const created = rows(
      await this.db
        .from('matches')
        .insert({
          league_id: team.leagueId,
          home_team_id: input.home ? team.id : opponent.id,
          away_team_id: input.home ? opponent.id : team.id,
          venue_id: input.venueId,
          start_at: input.start,
          kind: input.kind,
          created_by: this.me,
        })
        .select('id'),
    )[0]
    return created.id as string
  }

  async reset() {
    // Mit Konto gibt es nichts zurückzusetzen
  }
}
