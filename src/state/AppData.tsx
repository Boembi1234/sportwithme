import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { dataSource } from '../data'
import type { FixtureInput, FixtureResult, OtherMatchInput, ReportInput, TeamInput, TeamPatch, VenueInput } from '../data/source'
import type { FlagTarget, PotmVote, RosterSpot, Team, Venue, CheckInPost } from '../domain/types'
import { now } from '../domain/clock'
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
  answerInvitation(matchId: string, fromUserId: string, going: boolean): Promise<void>
  joinMeetup(matchId: string, organizerId: string): Promise<void>
  createVenue(input: VenueInput): Promise<Venue>
  /** Team erfassen und ihm gleich beitreten */
  createTeam(input: TeamInput): Promise<Team>
  setMyTeam(teamId: string, member: boolean): Promise<void>
  addFixtures(teamId: string, fixtures: FixtureInput[]): Promise<FixtureResult>
  setTeamCalendar(teamId: string, url: string): Promise<void>
  inviteToTeam(teamId: string, userIds: string[]): Promise<void>
  answerTeamInvite(teamId: string, join: boolean): Promise<void>
  /** «Ich spiele heute» setzen oder zurücknehmen */
  setPlaying(matchId: string, teamId: string | null, plays: boolean): Promise<void>
  addComment(matchId: string, body: string): Promise<void>
  deleteComment(id: string): Promise<void>
  setCheer(matchId: string, toId: string, on: boolean): Promise<void>
  flagResult(matchId: string, home: number, away: number): Promise<void>
  deleteReport(matchId: string): Promise<void>
  block(userId: string, on: boolean): Promise<void>
  reportContent(target: FlagTarget, id: string, reason?: string): Promise<void>
  updateProfile(input: { name?: string; avatar?: string | null }): Promise<void>
  addSpot(teamId: string, spot: { name: string; number?: number; position?: string }): Promise<void>
  updateSpot(id: string, patch: { name?: string; number?: number | null; position?: string | null; role?: RosterSpot['role'] }): Promise<void>
  removeSpot(id: string): Promise<void>
  followSpot(id: string, on: boolean): Promise<void>
  /** Team-Link einlösen; gibt das Team zurück */
  joinTeam(code: string, spotId?: string): Promise<string>
  updateTeam(teamId: string, patch: TeamPatch): Promise<void>
  votePotm(matchId: string, nomineeId: string | null): Promise<void>
  requestFriend(userId: string): Promise<'pending' | 'accepted'>
  answerFriend(userId: string, accept: boolean): Promise<void>
  /** «Anderes Spiel» erfassen; gibt die Spiel-ID zurück */
  createMatch(input: OtherMatchInput): Promise<string>
  /** Zusagen und Check-ins auf den Ausgangsstand setzen */
  reset(): Promise<void>
}

const Context = createContext<AppData | null>(null)

async function loadAll(): Promise<RawData> {
  const [venues, leagues, teams, users, matches, attendances, checkIns, reports, applause, invitations, meetups, teamInvites, matchPlayers, comments, cheers, resultFlags, blocks, roster, spotFollows, potmVotes, friendRequests] = await Promise.all([
    dataSource.getVenues(),
    dataSource.getLeagues(),
    dataSource.getTeams(),
    dataSource.getUsers(),
    dataSource.getMatches(),
    dataSource.getAttendances(),
    dataSource.getCheckIns(),
    dataSource.getReports(),
    dataSource.getApplause(),
    dataSource.getInvitations(),
    dataSource.getMeetups(),
    dataSource.getTeamInvites(),
    dataSource.getMatchPlayers(),
    dataSource.getComments(),
    dataSource.getCheers(),
    dataSource.getResultFlags(),
    dataSource.getBlocks(),
    dataSource.getRoster(),
    Promise.resolve([] as string[]), // Kader-Plätze folgen: nicht mehr in der App
    Promise.resolve([] as PotmVote[]), // Spieler des Spiels: nicht mehr in der App
    dataSource.getFriendRequests(),
  ])
  return { venues, leagues, teams, users, matches, attendances, checkIns, reports, applause, invitations, meetups, teamInvites, matchPlayers, comments, cheers, resultFlags, blocks, roster, spotFollows, potmVotes, friendRequests }
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [raw, setRaw] = useState<RawData | null>(null)

  useEffect(() => {
    let cancelled = false
    loadAll().then((data) => {
      if (!cancelled) setRaw(data)
    })
    return () => {
      cancelled = true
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
    const reports = await dataSource.saveReport(matchId, input, now())
    setRaw((prev) => (prev ? { ...prev, reports } : prev))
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

  const answerInvitation = useCallback(async (matchId: string, fromUserId: string, going: boolean) => {
    const invitations = await dataSource.answerInvitation(matchId, fromUserId, going)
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
    setRaw(await loadAll())
    return venue
  }, [])

  const createTeam = useCallback(async (input: TeamInput) => {
    const team = await dataSource.createTeam(input)
    await dataSource.setMyTeam(team.id, true)
    setRaw(await loadAll())
    return team
  }, [])

  const setMyTeam = useCallback(async (teamId: string, member: boolean) => {
    await dataSource.setMyTeam(teamId, member)
    setRaw(await loadAll())
  }, [])

  const addFixtures = useCallback(async (teamId: string, fixtures: FixtureInput[]) => {
    const count = await dataSource.addFixtures(teamId, fixtures)
    setRaw(await loadAll())
    return count
  }, [])

  const setTeamCalendar = useCallback(async (teamId: string, url: string) => {
    await dataSource.setTeamCalendar(teamId, url)
    setRaw(await loadAll())
  }, [])

  const inviteToTeam = useCallback(async (teamId: string, userIds: string[]) => {
    await dataSource.inviteToTeam(teamId, userIds)
    setRaw(await loadAll())
    // Ohne Backend antwortet niemand: Die Demo lässt Teamkollegen nach kurzer Zeit reagieren
    window.setTimeout(async () => {
      if (await dataSource.demoTeamReplies?.(teamId)) setRaw(await loadAll())
    }, 2500)
  }, [])

  const answerTeamInvite = useCallback(async (teamId: string, join: boolean) => {
    await dataSource.answerTeamInvite(teamId, join)
    setRaw(await loadAll())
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

  const setCheer = useCallback(async (matchId: string, toId: string, on: boolean) => {
    const cheers = await dataSource.setCheer(matchId, toId, on)
    setRaw((prev) => (prev ? { ...prev, cheers } : prev))
  }, [])

  const flagResult = useCallback(async (matchId: string, home: number, away: number) => {
    await dataSource.flagResult(matchId, home, away)
    setRaw(await loadAll())
  }, [])

  const deleteReport = useCallback(async (matchId: string) => {
    const reports = await dataSource.deleteReport(matchId)
    setRaw((prev) => (prev ? { ...prev, reports } : prev))
  }, [])

  const block = useCallback(async (userId: string, on: boolean) => {
    await dataSource.block(userId, on)
    setRaw(await loadAll())
  }, [])

  const reportContent = useCallback(async (target: FlagTarget, id: string, reason?: string) => {
    await dataSource.reportContent(target, id, reason)
  }, [])

  const updateProfile = useCallback(async (input: { name?: string; avatar?: string | null }) => {
    await dataSource.updateProfile(input)
    setRaw(await loadAll())
  }, [])

  const addSpot = useCallback(async (teamId: string, spot: { name: string; number?: number; position?: string }) => {
    const roster = await dataSource.addSpot(teamId, spot)
    setRaw((prev) => (prev ? { ...prev, roster } : prev))
  }, [])
  const updateSpot = useCallback(async (id: string, patch: { name?: string; number?: number | null; position?: string | null; role?: RosterSpot['role'] }) => {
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
    setRaw(await loadAll())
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
    setRaw(await loadAll())
    return result
  }, [])
  const answerFriend = useCallback(async (userId: string, accept: boolean) => {
    await dataSource.answerFriend(userId, accept)
    setRaw(await loadAll())
  }, [])
  const createMatch = useCallback(async (input: OtherMatchInput) => {
    const id = await dataSource.createMatch(input)
    setRaw(await loadAll())
    return id
  }, [])

  const reset = useCallback(async () => {
    await dataSource.reset()
    setRaw(await loadAll())
  }, [])

  const value = useMemo(
    () =>
      raw
        ? {
            world: buildWorld(raw),
            setGoing, checkIn, saveReport, setApplause, invite, answerInvitation, createVenue, createTeam, setMyTeam, addFixtures,
            setTeamCalendar, inviteToTeam, answerTeamInvite, setPlaying, addComment, deleteComment, setCheer, flagResult, deleteReport,
            block, reportContent, updateProfile, addSpot, updateSpot, removeSpot, followSpot, joinTeam, updateTeam, votePotm, joinMeetup,
            requestFriend, answerFriend, createMatch, reset,
          }
        : null,
    [raw, setGoing, checkIn, saveReport, setApplause, invite, answerInvitation, createVenue, createTeam, setMyTeam, addFixtures, setTeamCalendar, inviteToTeam, answerTeamInvite, setPlaying, addComment, deleteComment, setCheer, flagResult, deleteReport, block, reportContent, updateProfile, addSpot, updateSpot, removeSpot, followSpot, joinTeam, updateTeam, votePotm, joinMeetup, requestFriend, answerFriend, createMatch, reset],
  )

  // Die lokalen Daten sind sofort da; ein Ladezustand wird erst mit einem
  // echten Backend nötig.
  if (!value) return null
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAppDataOptional(): AppData | null {
  return useContext(Context)
}

export function useAppData(): AppData {
  const value = useContext(Context)
  if (!value) throw new Error('useAppData ausserhalb von AppDataProvider verwendet')
  return value
}
