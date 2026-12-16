import type { SupabaseClient } from '@supabase/supabase-js'
import { dataUrlToBlob } from '../domain/photo'
import { normalize } from '../domain/ics'
import type {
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
} from '../domain/types'
import type { DataSource, FixtureInput, FixtureResult, ReportInput, TeamInput, VenueInput } from './source'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** Wirft bei einem Fehler der Datenbank, damit er nicht still verschluckt wird */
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
    return rows<Venue>(await this.db.from('venues').select('id, name, city, canton, country, kind, lat, lng').limit(10000))
  }

  async getLeagues() {
    return rows<League>(await this.db.from('leagues').select('id, sport, name'))
  }

  async getTeams() {
    return rows(await this.db.from('teams').select('id, name, label, league_id, venue_id, created_by, calendar_url, opponent').limit(10000)).map(
      (t): Team => ({
        id: t.id,
        name: t.name,
        label: t.label ?? undefined,
        leagueId: t.league_id,
        venueId: t.venue_id,
        custom: t.created_by != null,
        calendarUrl: t.calendar_url ?? undefined,
        opponent: t.opponent || undefined,
      }),
    )
  }

  /** Ich und meine Freunde, mit den Teams, in denen sie spielen */
  async getUsers() {
    const friends = rows(await this.db.from('friendships').select('friend_id').eq('user_id', this.me)).map((f) => f.friend_id as string)
    const ids = [this.me, ...friends]
    const [profiles, members] = await Promise.all([
      this.db.from('profiles').select('id, name, initials').in('id', ids),
      this.db.from('team_members').select('team_id, user_id').in('user_id', ids),
    ])
    const teamIds = new Map<string, string[]>()
    for (const m of rows(members)) teamIds.set(m.user_id, [...(teamIds.get(m.user_id) ?? []), m.team_id])
    return rows(profiles).map(
      (p): User => ({ id: p.id, name: p.name, initials: p.initials, teamIds: teamIds.get(p.id) ?? [], isMe: p.id === this.me || undefined }),
    )
  }

  async getMatches() {
    // Die Datenschnittstelle liefert höchstens 1000 Zeilen pro Abfrage
    const all: Match[] = []
    for (let from = 0; ; from += 1000) {
      const page = rows(
        await this.db
          .from('matches')
          .select('id, league_id, home_team_id, away_team_id, venue_id, start_at, result_home, result_away, result_note, external_id')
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
    const list = rows(await this.db.from('reports').select('*'))
    // Fotos liegen privat; die Adressen gelten eine Stunde
    const urls = await this.signedPhotos(list.flatMap((r) => (r.photo_path ? [r.photo_path as string] : [])))
    return list.map(
      (r): MatchReport => ({
        userId: r.user_id,
        matchId: r.match_id,
        at: new Date(r.at).toISOString(),
        stats: r.stats,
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
      (i): Invitation => ({ fromUserId: i.from_user_id, toUserId: i.to_user_id, matchId: i.match_id, status: i.status }),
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
    rows(
      await this.db.from('reports').upsert({
        user_id: this.me,
        match_id: matchId,
        at: at.toISOString(),
        stats: input.stats,
        note: input.note ?? null,
        photo_path: input.photo ? path : null,
        result_home: input.result?.home ?? null,
        result_away: input.result?.away ?? null,
        result_note: input.result?.note ?? null,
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

  async answerInvitation(matchId: string, fromUserId: string, going: boolean) {
    rows(
      await this.db
        .from('invitations')
        .update({ status: going ? 'going' : 'declined' })
        .eq('from_user_id', fromUserId)
        .eq('to_user_id', this.me)
        .eq('match_id', matchId),
    )
    if (going) await this.setAttendance(matchId, true)
    return this.getInvitations()
  }

  async createVenue(input: VenueInput) {
    return rows<Venue>(await this.db.from('venues').insert({ ...input, created_by: this.me }).select('id, name, city, canton, country, kind, lat, lng'))[0]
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
    if (member) rows(await this.db.from('team_members').upsert({ team_id: teamId, user_id: this.me }, { ignoreDuplicates: true }))
    else rows(await this.db.from('team_members').delete().eq('team_id', teamId).eq('user_id', this.me))
  }

  async setTeamCalendar(teamId: string, url: string) {
    rows(await this.db.from('teams').update({ calendar_url: url }).eq('id', teamId))
  }

  async addFixtures(teamId: string, fixtures: FixtureInput[]): Promise<FixtureResult> {
    const teams = await this.getTeams()
    const team = teams.find((t) => t.id === teamId)!
    const ids = fixtures.flatMap((f) => (f.externalId ? [f.externalId] : []))
    const known = ids.length
      ? rows(await this.db.from('matches').select('id, external_id, start_at, venue_id').in('external_id', ids))
      : []
    // Bekannte Spiele aus dem Abo: Zeit und Halle nachführen
    let moved = 0
    for (const match of known) {
      const again = fixtures.find((f) => f.externalId === match.external_id)!
      if (new Date(match.start_at).getTime() === new Date(again.start).getTime() && match.venue_id === again.venueId) continue
      rows(await this.db.from('matches').update({ start_at: again.start, venue_id: again.venueId }).eq('id', match.id))
      moved += 1
    }
    const knownIds = new Set(known.map((m) => m.external_id as string))
    fixtures = fixtures.filter((f) => !f.externalId || !knownIds.has(f.externalId))
    const existing = rows(await this.db.from('matches').select('start_at').or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`)).map((m) =>
      new Date(m.start_at).getTime(),
    )
    const taken = new Set(existing)
    const newTeams: Row[] = []
    const matches: Row[] = []
    for (const fixture of fixtures) {
      const time = new Date(fixture.start).getTime()
      // Dasselbe Team zur selben Zeit: Das Spiel ist schon erfasst
      if (taken.has(time)) continue
      taken.add(time)
      let opponent = [...teams, ...newTeams.map((t) => ({ id: t.id, name: t.name, leagueId: t.league_id }))].find(
        (t) => t.id !== teamId && t.leagueId === team.leagueId && normalize(t.name) === normalize(fixture.opponent),
      )
      if (!opponent) {
        const row = { id: crypto.randomUUID(), name: fixture.opponent.trim(), league_id: team.leagueId, created_by: this.me, opponent: true }
        newTeams.push(row)
        opponent = { id: row.id, name: row.name, leagueId: row.league_id }
      }
      matches.push({
        league_id: team.leagueId,
        home_team_id: fixture.home ? teamId : opponent.id,
        away_team_id: fixture.home ? opponent.id : teamId,
        venue_id: fixture.venueId,
        start_at: fixture.start,
        external_id: fixture.externalId ?? null,
        created_by: this.me,
      })
    }
    if (newTeams.length) rows(await this.db.from('teams').insert(newTeams))
    if (matches.length) rows(await this.db.from('matches').insert(matches))
    return { added: matches.length, moved }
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

  async addFriend(userId: string) {
    rows(await this.db.rpc('add_friend', { other: userId }))
  }

  async reset() {
    // Mit Konto gibt es nichts zurückzusetzen
  }
}
