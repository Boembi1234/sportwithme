import { regionKey } from './regions'
import type { Contest, FriendRequests, PotmVote, RosterSpot, Cheer, Comment, MatchPlayer, ResultFlag, ResultStatus, Meetup, TeamInvite, Applause, Attendance, Invitation, InvitationStatus, CheckIn, League, Match, MatchReport, MatchResult, Sport, Team, User, Venue } from './types'
import { dayKey } from './dates'
import {
  collect,
  emptyCollection,
  newItems,
  scoreCheckIn,
  type Collection,
  type ScoreResult,
} from './scoring'

export interface RawData {
  venues: Venue[]
  leagues: League[]
  teams: Team[]
  users: User[]
  /** Wer mir folgt; fehlt in älteren Zwischenspeichern */
  followers?: User[]
  matches: Match[]
  attendances: Attendance[]
  checkIns: CheckIn[]
  reports: MatchReport[]
  applause: Applause[]
  invitations: Invitation[]
  meetups: Meetup[]
  teamInvites: TeamInvite[]
  matchPlayers: MatchPlayer[]
  comments: Comment[]
  /** Fehlt in älteren Zwischenspeichern */
  contests?: Contest[]
  cheers: Cheer[]
  resultFlags: ResultFlag[]
  /** Personen, die ich blockiert habe */
  blocks: string[]
  roster: RosterSpot[]
  /** Kaderplätze ohne Konto, denen ich folge */
  spotFollows: string[]
  potmVotes: PotmVote[]
  friendRequests: FriendRequests
}

/** Kommentar mit Person */
export interface CommentEntry {
  id: string
  user: User
  body: string
  at: Date
}

/** Der Spielbericht einer Person zu einem Spiel */
export interface ReportEntry {
  user: User
  /** Team, für das die Person in diesem Spiel antrat */
  team: Team
  at: Date
  stats: Record<string, number>
  note?: string
  photo?: string
}

/** Ein Spiel mit allem, was die Oberfläche dazu braucht */
export interface MatchInfo {
  match: Match
  start: Date
  day: string
  home: Team
  away: Team
  league: League
  sport: Sport
  venue: Venue
  /** Freunde, die in einem der beiden Teams spielen */
  friendsPlaying: User[]
  /** Freunde, die zugesagt haben */
  friendsGoing: User[]
  /** Freunde, die an diesem Spiel eingecheckt haben */
  friendsCheckedIn: User[]
  iGo: boolean
  iCheckedIn: boolean
  /** Ich spiele selbst in einem der beiden Teams */
  ownMatch: boolean
  /** Ich als Spieler dieses Spiels, sonst `null`; für Avatare und Sätze */
  mePlayer: User | null
  /** Offizielles Resultat, sonst das aus einem Spielbericht */
  result: MatchResult | null
  /** Spielberichte von mir und meinen Freunden, meiner zuerst */
  reports: ReportEntry[]
  myReport: ReportEntry | null
  /** Wie viele dem Beitrag zu diesem Spiel applaudiert haben */
  applause: number
  applaudedByMe: boolean
  /** Wer applaudiert hat, ich zuerst */
  applauders: User[]
  /** Freunde, die ich an dieses Spiel eingeladen habe, mit ihrer Antwort */
  invited: { user: User; status: InvitationStatus }[]
  /** Freunde, deren Einladung an mich noch offen ist */
  invitedBy: User[]
  /** Meine Wertung, falls ich eingecheckt habe */
  myScore: ScoreResult | null
  /** Was dieses Spiel für mich neu freischalten würde */
  fresh: { venue: boolean; league: boolean; canton: boolean; sport: boolean }
  isNew: boolean
  /** Wer aus der Crew angesagt hat, dass sie oder er spielt, ich eingeschlossen */
  playing: User[]
  /** Ich habe «Ich spiele heute» gesagt */
  iPlay: boolean
  /** Kommentare, älteste zuerst */
  comments: CommentEntry[]
  /** Wer anfeuert, je Person, die spielt */
  cheers: Map<string, CheerEntry[]>
  /** Wer das Resultat aus einem Bericht übernommen hat */
  resultBy: User | null
  resultStatus: ResultStatus
  /** Mein Vorschlag, falls ich das Resultat bestritten habe */
  myFlag: { home: number; away: number } | null
  /** Abmachungen von mir und Freunden; meine Antwort, falls ich dabei bin */
  meetups: MatchMeetup[]
}

export interface MatchMeetup {
  organizer: User
  note?: string
  /** Wer zugesagt hat, ohne Veranstalter */
  going: User[]
  mine: 'organizer' | InvitationStatus | null
}

export interface ScoredCheckIn {
  checkIn: CheckIn
  score: ScoreResult
}

/** Ein Check-in, wie er im Feed erscheint */
export interface CheckInItem {
  kind: 'checkIn'
  user: User
  info: MatchInfo
  score: ScoreResult
  at: Date
  /** Andere aus dem Freundeskreis am selben Spiel */
  companions: User[]
  note?: string
  photo?: string
}

/**
 * Ein Spiel mit Spielberichten. Mehrere Berichte zum selben Spiel ergeben
 * einen Beitrag, nicht einen pro Person.
 */
export interface ReportItem {
  kind: 'report'
  info: MatchInfo
  /** Zeitpunkt des jüngsten Berichts */
  at: Date
  /** Turniertag: alle Spiele desselben Teams am selben Tag und Ort, nach Anpfiff */
  tournament?: MatchInfo[]
}

/** Jemand feuert an. Ohne `user`: eine Person, die ich nicht kenne, z. B. wer mir folgt */
export interface CheerEntry {
  id: string
  user: User | null
  body?: string
}

/** Wettkampf einer Person, mit Resultat oder erst angekündigt */
export interface ContestEntry {
  id: string
  user: User
  sport: string
  /** Name des Wettkampfs */
  event: string
  day: Date
  /** Startzeit, z. B. «08:30»; ohne gilt der ganze Tag */
  start?: string
  at: Date
  /** Leer, solange der Wettkampf nur angekündigt ist */
  result: string
  note?: string
  photo?: string
  companions: User[]
  applause: number
  applaudedByMe: boolean
  /** Wer applaudiert hat, ich zuerst */
  applauders: User[]
  comments: CommentEntry[]
  cheers: CheerEntry[]
}

export interface ContestItem {
  kind: 'contest'
  user: User
  contest: ContestEntry
  at: Date
}

export type FeedItem = CheckInItem | ReportItem | ContestItem

/** Eine Person in einer Abmachung */
export interface PlanMember {
  user: User
  status: 'organizer' | InvitationStatus
}

/** Abmachung zu einem Spiel: wer sie vorgeschlagen hat, wer eingeladen ist, wo man sich trifft */
export interface Plan {
  info: MatchInfo
  organizer: User
  note?: string
  /** Veranstalter zuerst, dann wer zusagt, wer offen ist, wer absagt */
  members: PlanMember[]
  /** Eingeladene ausserhalb meines Freundeskreises */
  others: number
  /** Meine Antwort, falls ich eingeladen bin */
  mine: 'organizer' | InvitationStatus
}

export interface UserStanding {
  user: User
  points: number
  collection: Collection
  checkIns: ScoredCheckIn[]
}

export interface World {
  me: User
  /** Teams, in denen ich selbst spiele */
  myTeams: Team[]
  /** Freunde, Teamkollegen (`viaTeam`) und wem ich folge (`followed`) */
  friends: User[]
  followers: User[]
  venues: Venue[]
  leagues: League[]
  teams: Team[]
  /** Meine Einladungen an Teamkollegen */
  teamInvites: TeamInvite[]
  matches: MatchInfo[]
  matchById: Map<string, MatchInfo>
  standings: Map<string, UserStanding>
  /** Rangliste der Saison, beste zuerst */
  ranking: UserStanding[]
  /** Wettkämpfe in jeder Sportart, neueste zuerst; zählen nicht für Bilanz, Punkte und Ranglisten */
  contests: ContestEntry[]
  /** Angekündigte Wettkämpfe ohne Resultat, der nächste zuerst */
  announced: ContestEntry[]
  /** Check-ins, Spielberichte und Wettkämpfe aller, neueste zuerst */
  feed: FeedItem[]
  /** Anzahl meiner gewerteten Spiele je Tag */
  myScoredPerDay: Map<string, number>
  /** Abmachungen zu kommenden Spielen, an denen ich beteiligt bin, nach Anstoss */
  plans: Plan[]
  /** Personen, die ich blockiert habe */
  blocks: string[]
  /** Kader aller sichtbaren Teams */
  roster: RosterSpot[]
  spotFollows: string[]
  potmVotes: PotmVote[]
  friendRequests: FriendRequests
}

function byId<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]))
}

export function buildWorld(raw: RawData): World {
  const me = raw.users.find((u) => u.isMe)!
  const friends = raw.users.filter((u) => !u.isMe)
  const venues = byId(raw.venues)
  const leagues = byId(raw.leagues)
  const teams = byId(raw.teams)
  const users = byId(raw.users)
  const matches = byId(raw.matches)

  const plays = (user: User, m: Match) => user.teamIds.includes(m.homeTeamId) || user.teamIds.includes(m.awayTeamId)

  const checkInsByMatch = new Map<string, CheckIn[]>()
  for (const c of raw.checkIns) {
    const list = checkInsByMatch.get(c.matchId) ?? []
    list.push(c)
    checkInsByMatch.set(c.matchId, list)
  }

  // Punkte und Sammlung jeder Person entstehen aus ihren Check-ins in
  // zeitlicher Reihenfolge. So gibt es genau eine Stelle für die Regeln.
  const standings = new Map<string, UserStanding>()
  const myScoredPerDay = new Map<string, number>()
  for (const user of raw.users) {
    const collection = emptyCollection()
    const scoredPerDay = new Map<string, number>()
    const scored: ScoredCheckIn[] = []
    let points = 0
    const own = raw.checkIns
      .filter((c) => c.userId === user.id && matches.has(c.matchId))
      .sort((a, b) => a.at.localeCompare(b.at))

    for (const checkIn of own) {
      const m = matches.get(checkIn.matchId)!
      const league = leagues.get(m.leagueId)!
      const venue = venues.get(m.venueId)!
      const others = raw.users.filter((u) => u.id !== user.id && !u.followed)
      const day = dayKey(new Date(m.start))
      const item = { venueId: venue.id, leagueId: league.id, canton: regionKey(venue), sport: league.sport, approx: venue.approx }
      const score = scoreCheckIn({
        ...item,
        ownMatch: plays(user, m),
        friendPlays: others.some((u) => plays(u, m)),
        friendsPresent: (checkInsByMatch.get(m.id) ?? []).filter((c) => c.userId !== user.id && users.has(c.userId)).length,
        collection,
        scoredToday: scoredPerDay.get(day) ?? 0,
      })
      if (score.unscored !== 'ownMatch') collect(collection, item)
      if (!score.unscored) {
        scoredPerDay.set(day, (scoredPerDay.get(day) ?? 0) + 1)
        if (user.id === me.id) myScoredPerDay.set(day, scoredPerDay.get(day)!)
      }
      points += score.total
      scored.push({ checkIn, score })
    }
    standings.set(user.id, { user, points, collection, checkIns: scored })
  }

  const mine = standings.get(me.id)!
  const reportsByMatch = new Map<string, MatchReport[]>()
  for (const r of raw.reports) {
    if (!users.has(r.userId) || !matches.has(r.matchId)) continue
    const list = reportsByMatch.get(r.matchId) ?? []
    list.push(r)
    reportsByMatch.set(r.matchId, list)
  }
  const applauseByMatch = new Map<string, Set<string>>()
  for (const a of raw.applause) {
    const set = applauseByMatch.get(a.matchId) ?? new Set<string>()
    set.add(a.userId)
    applauseByMatch.set(a.matchId, set)
  }
  const going = new Map<string, string[]>()
  for (const a of raw.attendances) {
    const list = going.get(a.matchId) ?? []
    list.push(a.userId)
    going.set(a.matchId, list)
  }
  // Wer eine Einladung annimmt, geht hin
  for (const i of raw.invitations) {
    if (i.status !== 'going') continue
    const list = going.get(i.matchId) ?? []
    if (!list.includes(i.toUserId)) list.push(i.toUserId)
    going.set(i.matchId, list)
  }

  const playersByMatch = new Map<string, MatchPlayer[]>()
  for (const p of raw.matchPlayers) {
    if (p.status !== 'plays' || !users.has(p.userId)) continue
    playersByMatch.set(p.matchId, [...(playersByMatch.get(p.matchId) ?? []), p])
  }
  const commentsByMatch = new Map<string, CommentEntry[]>()
  for (const c of raw.comments) {
    const user = users.get(c.userId)
    if (!user) continue
    commentsByMatch.set(c.matchId, [...(commentsByMatch.get(c.matchId) ?? []), { id: c.id, user, body: c.body, at: new Date(c.at) }])
  }
  for (const list of commentsByMatch.values()) list.sort((a, b) => a.at.getTime() - b.at.getTime())

  const infos: MatchInfo[] = raw.matches
    .map((match) => {
      const league = leagues.get(match.leagueId)!
      const venue = venues.get(match.venueId)!
      const start = new Date(match.start)
      const attending = going.get(match.id) ?? []
      const present = checkInsByMatch.get(match.id) ?? []
      const home = teams.get(match.homeTeamId)!
      const away = teams.get(match.awayTeamId)!
      const written = reportsByMatch.get(match.id) ?? []
      const reports: ReportEntry[] = written
        .map((r) => {
          const user = users.get(r.userId)!
          return {
            user,
            // Das gemerkte Team gilt; ältere Berichte ohne Angabe richten sich nach der Mitgliedschaft
            team: r.teamId === away.id ? away : r.teamId === home.id ? home : user.teamIds.includes(away.id) && !user.teamIds.includes(home.id) ? away : home,
            at: new Date(r.at),
            stats: r.stats,
            photo: r.photo,
            note: r.note,
          }
        })
        .sort((a, b) => Number(b.user.id === me.id) - Number(a.user.id === me.id) || a.user.name.localeCompare(b.user.name))
      const applause = applauseByMatch.get(match.id)
      const fresh = newItems({
        venueId: venue.id,
        leagueId: league.id,
        canton: regionKey(venue),
        sport: league.sport,
        approx: venue.approx,
        collection: mine.collection,
      })
      return {
        match,
        start,
        day: dayKey(start),
        home,
        away,
        league,
        sport: league.sport,
        venue,
        friendsPlaying: friends.filter((u) => plays(u, match)),
        friendsGoing: friends.filter((u) => attending.includes(u.id)),
        friendsCheckedIn: friends.filter((u) => present.some((c) => c.userId === u.id)),
        iGo: attending.includes(me.id),
        iCheckedIn: present.some((c) => c.userId === me.id),
        ownMatch: plays(me, match),
        mePlayer: plays(me, match) ? me : null,
        result: match.result ?? written.find((r) => r.result)?.result ?? null,
        reports,
        myReport: reports.find((r) => r.user.id === me.id) ?? null,
        applause: applause?.size ?? 0,
        applaudedByMe: applause?.has(me.id) ?? false,
        invited: raw.invitations
          .filter((i) => i.matchId === match.id && i.fromUserId === me.id && users.has(i.toUserId))
          .map((i) => ({ user: users.get(i.toUserId)!, status: i.status })),
        invitedBy: raw.invitations
          .filter((i) => i.matchId === match.id && i.toUserId === me.id && i.status === 'open' && users.has(i.fromUserId))
          .map((i) => users.get(i.fromUserId)!),
        applauders: raw.users
          .filter((u) => applause?.has(u.id))
          .sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id)),
        myScore: mine.checkIns.find((c) => c.checkIn.matchId === match.id)?.score ?? null,
        fresh,
        isNew: fresh.venue || fresh.league || fresh.canton || fresh.sport,
        playing: (playersByMatch.get(match.id) ?? []).map((p) => users.get(p.userId)!),
        iPlay: (playersByMatch.get(match.id) ?? []).some((p) => p.userId === me.id),
        comments: commentsByMatch.get(match.id) ?? [],
        cheers: raw.cheers
          .filter((c) => c.matchId === match.id)
          .reduce(
            (map, c) => map.set(c.toId, [...(map.get(c.toId) ?? []), { id: c.id ?? `${c.fromId}:${c.toId}`, user: users.get(c.fromId) ?? null, body: c.body }]),
            new Map<string, CheerEntry[]>(),
          ),
        resultBy: (match.resultBy && users.get(match.resultBy)) || (!match.result ? (written.find((r) => r.result) && users.get(written.find((r) => r.result)!.userId)) : null) || null,
        resultStatus: match.resultStatus ?? (match.result ? 'confirmed' : written.some((r) => r.result) ? 'reported' : 'none'),
        myFlag: raw.resultFlags.find((f) => f.matchId === match.id && f.userId === me.id) ?? null,
        meetups: meetupsOf(raw, me, users, match.id),
      }
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime())

  const matchById = new Map(infos.map((i) => [i.match.id, i]))
  const checkInItems: CheckInItem[] = [...standings.values()]
    .flatMap((standing) =>
      standing.checkIns.map(({ checkIn, score }) => {
        const info = matchById.get(checkIn.matchId)!
        return {
          kind: 'checkIn' as const,
          user: standing.user,
          info,
          score,
          at: new Date(checkIn.at),
          note: checkIn.note,
          photo: checkIn.photo,
          companions: raw.users.filter(
            (u) => u.id !== standing.user.id && (checkInsByMatch.get(info.match.id) ?? []).some((c) => c.userId === u.id),
          ),
        }
      }),
    )
    .sort((a, b) => a.user.name.localeCompare(b.user.name))
  const reportItems: ReportItem[] = infos
    .filter((info) => info.reports.length > 0)
    .map((info) => ({
      kind: 'report' as const,
      info,
      at: new Date(Math.max(...info.reports.map((r) => r.at.getTime()))),
    }))
  // Turniertage: gleiches Team, gleicher Tag und Ort ergeben einen Beitrag
  const byDay = new Map<string, ReportItem>()
  const grouped: ReportItem[] = []
  for (const item of reportItems.sort((a, b) => b.at.getTime() - a.at.getTime())) {
    const key = `${item.info.reports[0].team.id}:${item.info.day}:${item.info.venue.id}`
    const first = byDay.get(key)
    if (!first) {
      byDay.set(key, item)
      grouped.push(item)
      continue
    }
    first.tournament = [...(first.tournament ?? [first.info]), item.info].sort((a, b) => a.start.getTime() - b.start.getTime())
  }
  const entries: ContestEntry[] = (raw.contests ?? [])
    .flatMap((a) => {
      const user = users.get(a.userId)
      if (!user) return []
      return [
        {
          id: a.id,
          user,
          sport: a.sport,
          event: a.event,
          day: new Date(`${a.day}T12:00:00`),
          start: a.start,
          at: new Date(a.at),
          result: a.result ?? '',
          note: a.note,
          photo: a.photo,
          companions: a.withIds.flatMap((id) => users.get(id) ?? []),
          applause: a.applause.length,
          applaudedByMe: a.applause.includes(me.id),
          applauders: raw.users.filter((u) => a.applause.includes(u.id)).sort((x, y) => Number(y.id === me.id) - Number(x.id === me.id)),
          comments: a.comments
            .flatMap((c) => {
              const author = users.get(c.userId)
              return author ? [{ id: c.id, user: author, body: c.body, at: new Date(c.at) }] : []
            })
            .sort((x, y) => x.at.getTime() - y.at.getTime()),
          cheers: (a.cheers ?? []).map((c) => ({ id: c.id, user: users.get(c.userId) ?? null, body: c.body })),
        },
      ]
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime())
  // Ohne Resultat ist es eine Ankündigung: kein Beitrag, zählt in keiner Statistik
  const contests = entries.filter((c) => c.result !== '')
  const announced = entries.filter((c) => c.result === '').sort((a, b) => a.day.getTime() - b.day.getTime() || (a.start ?? '').localeCompare(b.start ?? ''))
  const contestItems = contests.map((contest): ContestItem => ({ kind: 'contest', user: contest.user, contest, at: contest.at }))

  // Neueste Tage zuerst; am selben Tag stehen Spielberichte und Wettkämpfe vor dem Rest.
  // Stabil sortiert: bei gleicher Zeit bleiben Check-ins nach Namen geordnet
  const dayOf = (d: Date) => d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate()
  const rank = (item: FeedItem) => (item.kind === 'checkIn' ? 1 : 0)
  const feed: FeedItem[] = [...grouped, ...checkInItems, ...contestItems].sort(
    (a, b) => dayOf(b.at) - dayOf(a.at) || rank(a) - rank(b) || b.at.getTime() - a.at.getTime(),
  )

  return {
    me,
    plans: buildPlans(raw, me, users, matchById),
    myTeams: me.teamIds.flatMap((id) => teams.get(id) ?? []).filter((t) => !t.guest),
    friends,
    followers: raw.followers ?? [],
    venues: raw.venues,
    leagues: raw.leagues,
    teams: raw.teams,
    teamInvites: raw.teamInvites,
    matches: infos,
    matchById,
    standings,
    ranking: [...standings.values()].sort((a, b) => b.points - a.points || a.user.name.localeCompare(b.user.name)),
    contests,
    announced,
    feed,
    myScoredPerDay,
    blocks: raw.blocks,
    roster: raw.roster,
    spotFollows: raw.spotFollows,
    potmVotes: raw.potmVotes,
    friendRequests: raw.friendRequests,
  }
}

/** Was ein Check-in an diesem Spiel jetzt bringen würde */
export function previewScore(world: World, info: MatchInfo): ScoreResult {
  // Bei kommenden Spielen zählen Freunde mit Zusage als voraussichtlich vor Ort
  const present = new Set([...info.friendsCheckedIn, ...info.friendsGoing].map((u) => u.id))
  return scoreCheckIn({
    venueId: info.venue.id,
    leagueId: info.league.id,
    canton: regionKey(info.venue),
    sport: info.sport,
    ownMatch: info.ownMatch,
    friendPlays: info.friendsPlaying.some((u) => !u.followed),
    friendsPresent: present.size,
    collection: world.standings.get(world.me.id)!.collection,
    scoredToday: world.myScoredPerDay.get(info.day) ?? 0,
  })
}

const PLAN_ORDER: Record<PlanMember['status'], number> = { organizer: 0, going: 1, open: 2, declined: 3 }

function meetupsOf(raw: RawData, me: User, users: Map<string, User>, matchId: string): MatchMeetup[] {
  const organizers = new Set<string>()
  for (const m of raw.meetups) if (m.matchId === matchId) organizers.add(m.fromUserId)
  for (const i of raw.invitations) if (i.matchId === matchId) organizers.add(i.fromUserId)
  const list: MatchMeetup[] = []
  for (const id of organizers) {
    const organizer = users.get(id)
    if (!organizer) continue
    const invites = raw.invitations.filter((i) => i.matchId === matchId && i.fromUserId === id)
    list.push({
      organizer,
      note: raw.meetups.find((m) => m.matchId === matchId && m.fromUserId === id)?.note,
      going: invites.filter((i) => i.status === 'going' && users.has(i.toUserId)).map((i) => users.get(i.toUserId)!),
      mine: id === me.id ? 'organizer' : (invites.find((i) => i.toUserId === me.id)?.status ?? null),
    })
  }
  // Meine zuerst, dann die grösste
  return list.sort((a, b) => Number(b.mine === 'organizer') - Number(a.mine === 'organizer') || b.going.length - a.going.length)
}

function buildPlans(raw: RawData, me: User, users: Map<string, User>, matchById: Map<string, MatchInfo>): Plan[] {
  const groups = new Map<string, { fromUserId: string; matchId: string }>()
  for (const i of raw.invitations) {
    if (i.fromUserId !== me.id && i.toUserId !== me.id) continue
    groups.set(`${i.fromUserId}:${i.matchId}`, { fromUserId: i.fromUserId, matchId: i.matchId })
  }
  const plans: Plan[] = []
  for (const { fromUserId, matchId } of groups.values()) {
    const info = matchById.get(matchId)
    const organizer = users.get(fromUserId)
    if (!info || !organizer) continue
    const invited = raw.invitations.filter((i) => i.fromUserId === fromUserId && i.matchId === matchId)
    const known = invited.filter((i) => users.has(i.toUserId))
    const members: PlanMember[] = [
      { user: organizer, status: 'organizer' as const },
      ...known.map((i) => ({ user: users.get(i.toUserId)!, status: i.status })),
    ].sort((a, b) => PLAN_ORDER[a.status] - PLAN_ORDER[b.status])
    const mine = fromUserId === me.id ? 'organizer' : (invited.find((i) => i.toUserId === me.id)?.status ?? 'open')
    const note = raw.meetups.find((m) => m.fromUserId === fromUserId && m.matchId === matchId)?.note
    plans.push({ info, organizer, note, members, others: invited.length - known.length, mine })
  }
  return plans.sort((a, b) => a.info.start.getTime() - b.info.start.getTime())
}
