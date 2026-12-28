import { onPushOpen } from '../push'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { account, dataSource } from '../data'
import { breaksRules } from '../domain/rules'
import { LoadingShell } from '../ui/LoadingShell'
import type { ContestInput, CalendarImport, CalendarResult, FixtureInput, FixtureResult, OtherMatchInput, ReportInput, TeamInput, TeamPatch, PlaceInput, VenueInput } from '../data/source'
import type { FlagTarget, InvitationStatus, PotmVote, Team, Venue, CheckInPost } from '../domain/types'
import { now } from '../domain/clock'
import { inviteCodeFromPath } from '../public/InvitePage'
import { buildWorld, type RawData, type World } from '../domain/world'

interface AppData {
  world: World
  setGoing(matchId: string, going: boolean): Promise<void>
  checkIn(matchId: string, post?: CheckInPost): Promise<void>
  /** Meinen Spielbericht anlegen oder ersetzen */
  saveReport(matchId: string, input: ReportInput): Promise<void>
  setApplause(matchId: string, on: boolean): Promise<void>
  /** Freunde zu einem Spiel einladen, mit Treffpunkt */
  invite(matchId: string, userIds: string[], note?: string): Promise<void>
  answerInvitation(matchId: string, fromUserId: string, status: InvitationStatus): Promise<void>
  joinMeetup(matchId: string, organizerId: string): Promise<void>
  createVenue(input: VenueInput): Promise<Venue>
  placeVenue(venueId: string, place: PlaceInput): Promise<void>
  /** Team erfassen und ihm gleich beitreten */
  createTeam(input: TeamInput): Promise<Team>
  setMyTeam(teamId: string, member: boolean): Promise<void>
  addFixtures(teamId: string, fixtures: FixtureInput[]): Promise<FixtureResult>
  /** Kalender verbinden oder Datei übernehmen; in einem Zug, ganz oder gar nicht */
  importCalendar(input: CalendarImport): Promise<CalendarResult>
  /** Kalender meiner Teams sofort abgleichen */
  syncCalendar(teamId: string): Promise<{ added: number; moved: number; failed: number }>
  inviteToTeam(teamId: string, userIds: string[]): Promise<void>
  answerTeamInvite(teamId: string, join: boolean): Promise<void>
  /** «Ich spiele heute» setzen oder zurücknehmen */
  setPlaying(matchId: string, teamId: string | null, plays: boolean): Promise<void>
  addComment(matchId: string, body: string): Promise<void>
  deleteComment(id: string): Promise<void>
  /** Eigenen Eintrag anlegen oder ändern */
  saveContest(input: ContestInput): Promise<void>
  deleteContest(id: string): Promise<void>
  leaveContest(id: string): Promise<void>
  applaudContest(id: string, on: boolean): Promise<void>
  commentContest(id: string, body: string): Promise<void>
  deleteContestComment(commentId: string): Promise<void>
  setCheer(matchId: string, toId: string, on: boolean, body?: string): Promise<void>
  cheerContest(id: string, on: boolean, body?: string): Promise<void>
  flagResult(matchId: string, home: number, away: number): Promise<void>
  deleteReport(matchId: string): Promise<void>
  block(userId: string, on: boolean): Promise<void>
  reportContent(target: FlagTarget, id: string, reason?: string): Promise<void>
  updateProfile(input: { name?: string; avatar?: string | null }): Promise<void>
  addSpot(teamId: string, spot: { name: string; number?: number; position?: string }): Promise<void>
  updateSpot(id: string, patch: { name?: string; number?: number | null; position?: string | null }): Promise<void>
  removeSpot(id: string): Promise<void>
  followSpot(id: string, on: boolean): Promise<void>
  /** Team-Link einlösen; gibt das Team zurück */
  joinTeam(code: string, spotId?: string): Promise<string>
  updateTeam(teamId: string, patch: TeamPatch): Promise<void>
  votePotm(matchId: string, nomineeId: string | null): Promise<void>
  requestFriend(userId: string): Promise<'pending' | 'accepted'>
  follow(userId: string, on: boolean): Promise<void>
  removeFollower(userId: string): Promise<void>
  /** Gescannten Einladungslink einlösen; gibt die Person zurück, mit der ich jetzt verbunden bin */
  connectByLink(link: string): Promise<{ friendId: string; status: 'pending' | 'accepted' }>
  answerFriend(userId: string, accept: boolean): Promise<void>
  removeFriend(userId: string): Promise<void>
  /** «Anderes Spiel» erfassen; gibt die Spiel-ID zurück */
  createMatch(input: OtherMatchInput): Promise<string>
  /** Zusagen und Check-ins auf den Ausgangsstand setzen */
  reset(): Promise<void>
}

const Context = createContext<AppData | null>(null)

const EMPTY_REQUESTS = { incoming: [], outgoing: [] } as unknown as RawData['friendRequests']
// Erst beim Gebrauch lesen: Beim Laden dieser Datei steht das Konto noch nicht fest
const cacheKey = () => `sportwithme:cache:${account?.id ?? 'demo'}`
const queueKey = () => `sportwithme:queue:${account?.id ?? 'demo'}`

/** Zwischenstand gehört zu genau diesem Konto */
const isMine = (raw: RawData | null | undefined) => Boolean(raw?.users?.some((u) => u.isMe && u.id === account?.id))

/** Letzter vollständiger Stand, damit die App auch in der Halle ohne Netz startet */
function readCache(): { raw: RawData; at: number } | null {
  if (!account) return null
  try {
    // Alter gemeinsamer Schlüssel aus früheren Versionen
    localStorage.removeItem('sportwithme:cache:demo')
    const text = localStorage.getItem(cacheKey())
    const cached = text ? (JSON.parse(text) as { raw: RawData; at: number }) : null
    return cached && isMine(cached.raw) ? cached : null
  } catch {
    return null
  }
}
function writeCache(raw: RawData) {
  if (!account) return
  try {
    localStorage.setItem(cacheKey(), JSON.stringify({ raw, at: Date.now() }))
  } catch {
    // Speicher voll: dann eben ohne Zwischenstand
  }
}

/**
 * Alles laden. Jede Abfrage einzeln abgefangen: Fällt eine aus, gilt ihr
 * letzter Stand (oder leer). Ganz ohne Antwort wirft die Funktion.
 */
async function loadAll(previous?: RawData | null): Promise<{ raw: RawData; failed: number }> {
  let failed = 0
  const safe = <T,>(p: Promise<T>, key: keyof RawData, empty: T): Promise<T> =>
    // Zeitlimit: eine hängende Abfrage soll nicht die ganze App aufhalten
    Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000))]).catch(() => {
      failed += 1
      return (previous?.[key] as T | undefined) ?? empty
    })
  const [venues, leagues, teams, users, matches, attendances, checkIns, reports, applause, invitations, meetups, teamInvites, matchPlayers, comments, contests, cheers, resultFlags, blocks, roster, friendRequests, followers] = await Promise.all([
    safe(dataSource.getVenues(), 'venues', []),
    safe(dataSource.getLeagues(), 'leagues', []),
    safe(dataSource.getTeams(), 'teams', []),
    safe(dataSource.getUsers(), 'users', []),
    safe(dataSource.getMatches(), 'matches', []),
    safe(dataSource.getAttendances(), 'attendances', []),
    safe(dataSource.getCheckIns(), 'checkIns', []),
    safe(dataSource.getReports(), 'reports', []),
    safe(dataSource.getApplause(), 'applause', []),
    safe(dataSource.getInvitations(), 'invitations', []),
    safe(dataSource.getMeetups(), 'meetups', []),
    safe(dataSource.getTeamInvites(), 'teamInvites', []),
    safe(dataSource.getMatchPlayers(), 'matchPlayers', []),
    safe(dataSource.getComments(), 'comments', []),
    safe(dataSource.getContests(), 'contests', []),
    safe(dataSource.getCheers(), 'cheers', []),
    safe(dataSource.getResultFlags(), 'resultFlags', []),
    safe(dataSource.getBlocks(), 'blocks', []),
    safe(dataSource.getRoster(), 'roster', []),
    safe(dataSource.getFriendRequests(), 'friendRequests', EMPTY_REQUESTS),
    safe(dataSource.getFollowers(), 'followers', []),
  ])
  // Ohne mich (Profil) und ohne frühere Daten lässt sich nichts zeigen
  if (users.length === 0 && !previous) throw new Error('offline')
  // Mein Profil fehlt (noch): mit dem Konto weitermachen statt abzustürzen
  if (account && !users.some((u) => u.isMe)) {
    const me = account
    users.splice(0, users.length, { id: me.id, name: me.email.split('@')[0] || 'Ich', initials: (me.email[0] ?? 'I').toUpperCase(), teamIds: [], isMe: true }, ...users.map((u) => ({ ...u, isMe: undefined })))
  }
  const raw: RawData = { venues, leagues, teams, users, matches, attendances, checkIns, reports, applause, invitations, meetups, teamInvites, matchPlayers, comments, contests, cheers, resultFlags, blocks, roster, spotFollows: [], potmVotes: [] as PotmVote[], friendRequests, followers }
  if (failed === 0) writeCache(raw)
  return { raw, failed }
}

/** Kürzer weg als zwei Minuten: Der gezeigte Stand genügt */
const REFRESH_MS = 2 * 60_000

/** Seltener als alle sechs Stunden fragt auch der Server die Verbände nicht */
const CALENDAR_AGE_MS = 6 * 3_600_000

/** Meine Teams, deren Kalender lange nicht mehr abgeglichen wurde */
function dueCalendars({ users, teams }: RawData): string[] {
  const mine = new Set(users.find((u) => u.isMe)?.teamIds)
  return teams.filter((t) => mine.has(t.id) && t.calendarUrl && Date.now() - Date.parse(t.calendarSyncedAt ?? '1970-01-01') > CALENDAR_AGE_MS).map((t) => t.id)
}

/** Zustand der Verbindung: online, oder offline mit dem Stand der gezeigten Daten */
export interface Connection {
  offline: boolean
  /** Zeitpunkt der gezeigten Daten, wenn sie aus dem Zwischenspeicher kommen */
  staleAt: Date | null
  /** Berichte, die noch gesendet werden müssen */
  queued: number
  retry(): void
}
const ConnectionContext = createContext<Connection>({ offline: false, staleAt: null, queued: 0, retry: () => {} })
export function useConnection(): Connection {
  return useContext(ConnectionContext)
}

interface QueuedReport {
  matchId: string
  input: ReportInput
  at: string
}
function readQueue(): QueuedReport[] {
  try {
    return JSON.parse(localStorage.getItem(queueKey()) ?? '[]')
  } catch {
    return []
  }
}
function writeQueue(list: QueuedReport[]) {
  try {
    if (list.length) localStorage.setItem(queueKey(), JSON.stringify(list))
    else localStorage.removeItem(queueKey())
  } catch {
    // ignorieren
  }
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [cached] = useState(readCache)
  const [raw, setRawState] = useState<RawData | null>(cached?.raw ?? null)
  const [staleAt, setStaleAt] = useState<Date | null>(cached ? new Date(cached.at) : null)
  const [offline, setOffline] = useState(false)
  const [failedHard, setFailedHard] = useState(false)
  const [queued, setQueued] = useState(() => readQueue().length)
  const [attempt, setAttempt] = useState(0)
  // Jede Änderung hält den Zwischenstand aktuell
  const setRaw: typeof setRawState = useCallback((next) => {
    setRawState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next
      if (value) writeCache(value)
      return value
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    setFailedHard(false)
    ;(async () => {
      // Offline gespeicherte Berichte zuerst senden
      const queue = readQueue()
      const rest: QueuedReport[] = []
      for (const q of queue) {
        try {
          await dataSource.saveReport(q.matchId, q.input, new Date(q.at))
        } catch (error) {
          // Die Notiz verstösst gegen die Regeln: ohne sie senden, sonst käme der Bericht nie an
          if (breaksRules(error) && q.input.note) rest.push({ ...q, input: { ...q.input, note: undefined } })
          else rest.push(q)
        }
      }
      writeQueue(rest)
      if (!cancelled) setQueued(rest.length)
      try {
        const { raw: data, failed } = await loadAll(readCache()?.raw ?? null)
        if (cancelled) return
        setRawState(data)
        setOffline(failed > 0)
        if (failed === 0) setStaleAt(null)
        // Kalender meiner Teams im Hintergrund abgleichen, neu laden nur bei Änderungen
        const due = dueCalendars(data)
        const changed = due.length > 0 && (await dataSource.syncCalendars(due).then((r) => r.added + r.moved > 0, () => false))
        if (changed && !cancelled) setRaw((await loadAll(readCache()?.raw)).raw)
      } catch {
        if (cancelled) return
        setOffline(true)
        setFailedHard(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [attempt])

  // Zurück online: neu laden und Warteschlange senden
  useEffect(() => {
    const on = () => setAttempt((n) => n + 1)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  // Die App bleibt auf dem Handy tagelang offen: Beim Zurückkommen und nach dem
  // Antippen einer Mitteilung den neuen Stand holen
  useEffect(() => {
    if (!account) return
    let loaded = Date.now()
    const refresh = () => {
      loaded = Date.now()
      setAttempt((n) => n + 1)
    }
    const onShow = () => {
      if (document.visibilityState === 'visible' && Date.now() - loaded > REFRESH_MS) refresh()
    }
    document.addEventListener('visibilitychange', onShow)
    const stop = onPushOpen(refresh)
    return () => {
      document.removeEventListener('visibilitychange', onShow)
      stop()
    }
  }, [])

  const setGoing = useCallback(async (matchId: string, going: boolean) => {
    const attendances = await dataSource.setAttendance(matchId, going)
    setRaw((prev) => (prev ? { ...prev, attendances } : prev))
  }, [])

  const checkIn = useCallback(async (matchId: string, post?: CheckInPost) => {
    const checkIns = await dataSource.checkIn(matchId, now(), post)
    setRaw((prev) => (prev ? { ...prev, checkIns } : prev))
  }, [])

  const saveReport = useCallback(async (matchId: string, input: ReportInput) => {
    try {
      const reports = await dataSource.saveReport(matchId, input, now())
      setRaw((prev) => (prev ? { ...prev, reports } : prev))
    } catch (error) {
      // Ohne Netz: Bericht merken und senden, sobald die Verbindung zurück ist
      if (account && !navigator.onLine) {
        const list = [...readQueue().filter((q) => q.matchId !== matchId), { matchId, input, at: now().toISOString() }]
        writeQueue(list)
        setQueued(list.length)
        setOffline(true)
        return
      }
      throw error
    }
  }, [])

  const setApplause = useCallback(async (matchId: string, on: boolean) => {
    const applause = await dataSource.setApplause(matchId, on)
    setRaw((prev) => (prev ? { ...prev, applause } : prev))
  }, [])

  const invite = useCallback(async (matchId: string, userIds: string[], note?: string) => {
    const meetups = note === undefined ? null : await dataSource.setMeetupNote(matchId, note)
    const invitations = userIds.length ? await dataSource.invite(matchId, userIds) : null
    setRaw((prev) => (prev ? { ...prev, ...(invitations ? { invitations } : {}), ...(meetups ? { meetups } : {}) } : prev))
    if (!invitations) return
    // Ohne Backend antwortet niemand: Die Demo lässt Freunde nach kurzer Zeit reagieren
    window.setTimeout(async () => {
      const replied = await dataSource.demoReplies?.(matchId)
      if (replied) setRaw((prev) => (prev ? { ...prev, invitations: replied } : prev))
    }, 2500)
  }, [])

  const answerInvitation = useCallback(async (matchId: string, fromUserId: string, status: InvitationStatus) => {
    const invitations = await dataSource.answerInvitation(matchId, fromUserId, status)
    const attendances = await dataSource.getAttendances()
    setRaw((prev) => (prev ? { ...prev, invitations, attendances } : prev))
  }, [])

  const joinMeetup = useCallback(async (matchId: string, organizerId: string) => {
    const invitations = await dataSource.joinMeetup(matchId, organizerId)
    const attendances = await dataSource.getAttendances()
    setRaw((prev) => (prev ? { ...prev, invitations, attendances } : prev))
  }, [])

  const createVenue = useCallback(async (input: VenueInput) => {
    const venue = await dataSource.createVenue(input)
    setRaw((await loadAll(readCache()?.raw)).raw)
    return venue
  }, [])

  const placeVenue = useCallback(async (venueId: string, place: PlaceInput) => {
    await dataSource.placeVenue(venueId, place)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])

  const createTeam = useCallback(async (input: TeamInput) => {
    const team = await dataSource.createTeam(input)
    await dataSource.setMyTeam(team.id, true)
    setRaw((await loadAll(readCache()?.raw)).raw)
    return team
  }, [])

  const setMyTeam = useCallback(async (teamId: string, member: boolean) => {
    await dataSource.setMyTeam(teamId, member)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])

  const addFixtures = useCallback(async (teamId: string, fixtures: FixtureInput[]) => {
    const count = await dataSource.addFixtures(teamId, fixtures)
    setRaw((await loadAll(readCache()?.raw)).raw)
    return count
  }, [])

  const importCalendar = useCallback(async (input: CalendarImport) => {
    const result = await dataSource.importCalendar(input)
    setRaw((await loadAll(readCache()?.raw)).raw)
    return result
  }, [])

  const syncCalendar = useCallback(async (teamId: string) => {
    const result = await dataSource.syncCalendars([teamId], true)
    setRaw((await loadAll(readCache()?.raw)).raw)
    return result
  }, [])

  const inviteToTeam = useCallback(async (teamId: string, userIds: string[]) => {
    await dataSource.inviteToTeam(teamId, userIds)
    setRaw((await loadAll(readCache()?.raw)).raw)
    // Ohne Backend antwortet niemand: Die Demo lässt Teamkollegen nach kurzer Zeit reagieren
    window.setTimeout(async () => {
      if (await dataSource.demoTeamReplies?.(teamId)) setRaw((await loadAll(readCache()?.raw)).raw)
    }, 2500)
  }, [])

  const answerTeamInvite = useCallback(async (teamId: string, join: boolean) => {
    await dataSource.answerTeamInvite(teamId, join)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])

  const setPlaying = useCallback(async (matchId: string, teamId: string | null, plays: boolean) => {
    const matchPlayers = await dataSource.setPlaying(matchId, teamId, plays)
    setRaw((prev) => (prev ? { ...prev, matchPlayers } : prev))
  }, [])

  const addComment = useCallback(async (matchId: string, body: string) => {
    const comments = await dataSource.addComment(matchId, body)
    setRaw((prev) => (prev ? { ...prev, comments } : prev))
  }, [])

  const deleteComment = useCallback(async (id: string) => {
    const comments = await dataSource.deleteComment(id)
    setRaw((prev) => (prev ? { ...prev, comments } : prev))
  }, [])

  const saveContest = useCallback(async (input: ContestInput) => {
    const contests = await dataSource.saveContest(input, now())
    setRaw((prev) => (prev ? { ...prev, contests } : prev))
  }, [])

  const deleteContest = useCallback(async (id: string) => {
    const contests = await dataSource.deleteContest(id)
    setRaw((prev) => (prev ? { ...prev, contests } : prev))
  }, [])

  const leaveContest = useCallback(async (id: string) => {
    const contests = await dataSource.leaveContest(id)
    setRaw((prev) => (prev ? { ...prev, contests } : prev))
  }, [])

  const applaudContest = useCallback(async (id: string, on: boolean) => {
    const contests = await dataSource.applaudContest(id, on)
    setRaw((prev) => (prev ? { ...prev, contests } : prev))
  }, [])

  const commentContest = useCallback(async (id: string, body: string) => {
    const contests = await dataSource.commentContest(id, body)
    setRaw((prev) => (prev ? { ...prev, contests } : prev))
  }, [])

  const deleteContestComment = useCallback(async (commentId: string) => {
    const contests = await dataSource.deleteContestComment(commentId)
    setRaw((prev) => (prev ? { ...prev, contests } : prev))
  }, [])

  const setCheer = useCallback(async (matchId: string, toId: string, on: boolean, body?: string) => {
    const cheers = await dataSource.setCheer(matchId, toId, on, body)
    setRaw((prev) => (prev ? { ...prev, cheers } : prev))
  }, [])

  const cheerContest = useCallback(async (id: string, on: boolean, body?: string) => {
    const contests = await dataSource.cheerContest(id, on, body)
    setRaw((prev) => (prev ? { ...prev, contests } : prev))
  }, [])

  const flagResult = useCallback(async (matchId: string, home: number, away: number) => {
    await dataSource.flagResult(matchId, home, away)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])

  const deleteReport = useCallback(async (matchId: string) => {
    const reports = await dataSource.deleteReport(matchId)
    setRaw((prev) => (prev ? { ...prev, reports } : prev))
  }, [])

  const block = useCallback(async (userId: string, on: boolean) => {
    await dataSource.block(userId, on)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])

  const reportContent = useCallback(async (target: FlagTarget, id: string, reason?: string) => {
    await dataSource.reportContent(target, id, reason)
  }, [])

  const updateProfile = useCallback(async (input: { name?: string; avatar?: string | null }) => {
    await dataSource.updateProfile(input)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])

  const addSpot = useCallback(async (teamId: string, spot: { name: string; number?: number; position?: string }) => {
    const roster = await dataSource.addSpot(teamId, spot)
    setRaw((prev) => (prev ? { ...prev, roster } : prev))
  }, [])
  const updateSpot = useCallback(async (id: string, patch: { name?: string; number?: number | null; position?: string | null }) => {
    const roster = await dataSource.updateSpot(id, patch)
    setRaw((prev) => (prev ? { ...prev, roster } : prev))
  }, [])
  const removeSpot = useCallback(async (id: string) => {
    const roster = await dataSource.removeSpot(id)
    setRaw((prev) => (prev ? { ...prev, roster } : prev))
  }, [])
  const followSpot = useCallback(async (id: string, on: boolean) => {
    const spotFollows = await dataSource.followSpot(id, on)
    setRaw((prev) => (prev ? { ...prev, spotFollows } : prev))
  }, [])
  const joinTeam = useCallback(async (code: string, spotId?: string) => {
    const teamId = await dataSource.joinTeam(code, spotId)
    setRaw((await loadAll(readCache()?.raw)).raw)
    return teamId
  }, [])
  const updateTeam = useCallback(async (teamId: string, patch: TeamPatch) => {
    await dataSource.updateTeam(teamId, patch)
    const teams = await dataSource.getTeams()
    setRaw((prev) => (prev ? { ...prev, teams } : prev))
  }, [])
  const votePotm = useCallback(async (matchId: string, nomineeId: string | null) => {
    const potmVotes = await dataSource.votePotm(matchId, nomineeId)
    setRaw((prev) => (prev ? { ...prev, potmVotes } : prev))
  }, [])
  const requestFriend = useCallback(async (userId: string) => {
    const result = await dataSource.requestFriend(userId)
    setRaw((await loadAll(readCache()?.raw)).raw)
    return result
  }, [])
  const connectByLink = useCallback(async (link: string) => {
    let path = ''
    try {
      path = new URL(link).pathname
    } catch {
      throw new Error('kein Link')
    }
    const code = inviteCodeFromPath(path)
    if (!code) throw new Error('kein Einladungslink')
    let friendId = code
    let status: 'pending' | 'accepted' = 'accepted'
    if (path.startsWith('/freund/')) {
      // Alte Links tragen die Person selbst, keinen Code: Sie muss zustimmen
      if (code !== account?.id) status = await dataSource.requestFriend(code)
    } else {
      if (!dataSource.acceptInvite) throw new Error('nur mit Konto')
      friendId = await dataSource.acceptInvite(code)
    }
    setRaw((await loadAll(readCache()?.raw)).raw)
    return { friendId, status }
  }, [])
  const answerFriend = useCallback(async (userId: string, accept: boolean) => {
    await dataSource.answerFriend(userId, accept)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])
  const removeFriend = useCallback(async (userId: string) => {
    await dataSource.removeFriend(userId)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])
  const follow = useCallback(async (userId: string, on: boolean) => {
    await dataSource.follow(userId, on)
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])
  const removeFollower = useCallback(async (userId: string) => {
    await dataSource.removeFollower(userId)
    const followers = await dataSource.getFollowers()
    setRaw((prev) => (prev ? { ...prev, followers } : prev))
  }, [])
  const createMatch = useCallback(async (input: OtherMatchInput) => {
    const id = await dataSource.createMatch(input)
    setRaw((await loadAll(readCache()?.raw)).raw)
    return id
  }, [])

  const reset = useCallback(async () => {
    await dataSource.reset()
    setRaw((await loadAll(readCache()?.raw)).raw)
  }, [])

  const value = useMemo(
    () =>
      raw
        ? {
            world: buildWorld(raw),
            setGoing, checkIn, saveReport, setApplause, invite, answerInvitation, createVenue, placeVenue, createTeam, setMyTeam, addFixtures,
            importCalendar, syncCalendar, inviteToTeam, answerTeamInvite, setPlaying, addComment, deleteComment, setCheer, flagResult, deleteReport,
            saveContest, deleteContest, leaveContest, applaudContest, commentContest, deleteContestComment, cheerContest,
            block, reportContent, updateProfile, addSpot, updateSpot, removeSpot, followSpot, joinTeam, updateTeam, votePotm, joinMeetup,
            requestFriend, connectByLink, answerFriend, removeFriend, follow, removeFollower, createMatch, reset,
          }
        : null,
    [raw, setGoing, checkIn, saveReport, setApplause, invite, answerInvitation, createVenue, placeVenue, createTeam, setMyTeam, addFixtures, importCalendar, syncCalendar, inviteToTeam, answerTeamInvite, setPlaying, addComment, deleteComment, saveContest, deleteContest, leaveContest, applaudContest, commentContest, deleteContestComment, cheerContest, setCheer, flagResult, deleteReport, block, reportContent, updateProfile, addSpot, updateSpot, removeSpot, followSpot, joinTeam, updateTeam, votePotm, joinMeetup, requestFriend, connectByLink, answerFriend, removeFriend, follow, removeFollower, createMatch, reset],
  )

  const connection = useMemo<Connection>(
    () => ({ offline, staleAt, queued, retry: () => setAttempt((n) => n + 1) }),
    [offline, staleAt, queued],
  )
  // Noch keine Daten: App-Hülle mit Platzhaltern statt weissem Screen
  if (!value) return <LoadingShell failed={failedHard} onRetry={() => setAttempt((n) => n + 1)} />
  return (
    <ConnectionContext.Provider value={connection}>
      <Context.Provider value={value}>{children}</Context.Provider>
    </ConnectionContext.Provider>
  )
}

export function useAppDataOptional(): AppData | null {
  return useContext(Context)
}

export function useAppData(): AppData {
  const value = useContext(Context)
  if (!value) throw new Error('useAppData ausserhalb von AppDataProvider verwendet')
  return value
}
