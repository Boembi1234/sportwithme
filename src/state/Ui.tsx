import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onPushOpen } from '../push'
import { SEEN_TOUR, shouldTour } from './tour'
import type { Sport } from '../domain/types'

export type PostStart = 'played' | 'announce' | 'contest' | 'plan'

/** Was angefeuert wird: ein Spiel oder ein Wettkampf */
export interface CheerRef {
  matchId?: string
  contestId?: string
}

interface Ui {
  /** Geöffnetes Spiel-Detail */
  matchId: string | null
  openMatch(matchId: string): void
  closeMatch(): void
  /** Spiel, zu dem gerade ein Spielbericht geschrieben wird */
  reportMatchId: string | null
  openReport(matchId: string): void
  closeReport(): void
  /** Spiel, das gerade geteilt wird */
  shareMatchId: string | null
  /** Posten-Sheet; mit Spiel direkt beim Post zu diesem Spiel */
  post: { matchId: string | null; start?: PostStart; contestId?: string; result?: string } | null
  /** Ohne Angabe die Auswahl; mit Spiel der Fan-Post; mit `start` gleich «Spiel posten», «Spiel ankündigen» oder der eigene Eintrag */
  openPost(matchId?: string, start?: PostStart): void
  /** Eigenen Eintrag ändern; mit `plan` nur die Ankündigung, mit `result` das Resultat vorausgefüllt */
  editContest(id: string, start?: 'contest' | 'plan', result?: string): void
  /** Sheet nach dem Anfeuern, für einen Satz dazu */
  cheer: CheerRef | null
  openCheer(ref: CheerRef): void
  closeCheer(): void
  closePost(): void
  /** Belohnung nach einem frischen Check-in; earned: Abzeichen, die vorher fehlten */
  reward: { matchId: string; before: string[] } | null
  showReward(matchId: string, before: string[]): void
  closeReward(): void
  /** Geöffneter Wettkampf-Eintrag */
  contestId: string | null
  openContest(id: string): void
  closeContest(): void
  /** Abmachen-Sheet zu einem Spiel */
  planMatchId: string | null
  openPlan(matchId: string): void
  closePlan(): void
  /** Halle, die gerade auf die Karte gesetzt wird */
  placeVenueId: string | null
  openPlaceVenue(venueId: string): void
  closePlaceVenue(): void
  openShare(matchId: string): void
  closeShare(): void
  /** Offener Team-Bereich: Vereinssuche oder ein bestimmtes Team */
  teamFlow: TeamFlow | null
  openTeamFlow(flow: TeamFlow): void
  closeTeamFlow(): void
  /** Geöffnete Teamseite (nicht im Tab) */
  teamPageId: string | null
  openTeam(id: string): void
  closeTeam(): void
  /** Saison-Rückblick, z. B. 2025 für 2025/26 */
  recapSeason: number | null
  openRecap(season: number): void
  closeRecap(): void
  /** Suche nach Personen, Teams und Vereinen */
  /** Einführung: beim ersten Öffnen und über das Fragezeichen auf Home */
  tourOpen: boolean
  openTour(): void
  closeTour(): void
  searchOpen: boolean
  openSearch(): void
  closeSearch(): void
  /** Profil eines Freundes */
  friendId: string | null
  openFriend(id: string): void
  closeFriend(): void
  /** Freundesliste mit Einladen */
  friendsOpen: boolean
  openFriends(): void
  closeFriends(): void
  /** Liste «Meine Teams» */
  teamsOpen: boolean
  openTeams(): void
  closeTeams(): void
  accountOpen: boolean
  openAccount(): void
  closeAccount(): void
  /** Person aus einem geöffneten Freundes-Link */
  friendLinkId: string | null
  closeFriendLink(): void
  /** Demo-Schalter: tut so, als wäre man in der Halle */
  simulateLocation: boolean
  setSimulateLocation(on: boolean): void
}

/** create: Team mit diesem Namen fehlt; nach der Sportart geht es zum Kalender */
/**
 * Team suchen oder anlegen (ohne `teamId`), oder direkt in den Spielplan
 * eines Teams: Kalender holen (`import`) oder ein Spiel hinzufügen (`fixture`).
 */
/** `sport`: gleich bei den Vereinen dieser Sportart beginnen; `onboarding`: am Schluss zurück in den Einstieg statt auf die Teamseite */
export type TeamFlow = { teamId: null; create?: string; sport?: Sport; onboarding?: boolean } | { teamId: string; step: 'import' | 'fixture' }

const Context = createContext<Ui | null>(null)
const SIMULATE_KEY = 'sportwithme:simulate-location'

interface HistoryState {
  matchId?: string
  reportMatchId?: string
}

const MATCH_PATH = /^\/spiel\/([^/]+)\/?$/
const TEAM_PATH = /^\/team\/([^/]+)\/?$/
const CONTEST_PATH = /^\/wettkampf\/([^/]+)\/?$/
const FRIENDS_PATH = /^\/freunde\/?$/
const FRIEND_PATH = /^\/freund\/([^/]+)\/?$/
const RECAP_PATH = /^\/rueckblick\/(\d{4})(?:-\d{2})?\/?$/

/** Adresse eines Teams, für den Einladungslink */
export function teamUrl(id: string): string {
  return `${window.location.origin}/team/${encodeURIComponent(id)}`
}

/** Aus einer Mitteilung geöffnet */
function readContestId(path = window.location.pathname): string | null {
  const found = CONTEST_PATH.exec(path)
  return found ? decodeURIComponent(found[1]) : null
}

function readTeamPage(): string | null {
  const path = TEAM_PATH.exec(window.location.pathname)
  return path ? decodeURIComponent(path[1]) : null
}

/** Adresse eines Spiels; Uhr-Parameter und Tab bleiben erhalten */
export function matchUrl(id: string | null): string {
  return `${id ? `/spiel/${encodeURIComponent(id)}` : '/'}${window.location.search}${window.location.hash}`
}

// Das Spiel steht im Verlauf oder, bei einem geteilten Link, in der Adresse
function readMatchId(): string | null {
  const fromState = (window.history.state as HistoryState | null)?.matchId
  if (fromState) return fromState
  const path = MATCH_PATH.exec(window.location.pathname)
  return path ? decodeURIComponent(path[1]) : null
}

function readReportId(): string | null {
  return (window.history.state as HistoryState | null)?.reportMatchId ?? null
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [matchId, setMatchId] = useState<string | null>(readMatchId)
  const [reportMatchId, setReportMatchId] = useState<string | null>(readReportId)
  const [simulateLocation, setSimulate] = useState(() => localStorage.getItem(SIMULATE_KEY) === '1')

  // Das Detail liegt im Browser-Verlauf, damit «Zurück» es schliesst.
  useEffect(() => {
    const onPop = () => {
      setMatchId(readMatchId())
      setReportMatchId(readReportId())
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const [shareMatchId, setShareMatchId] = useState<string | null>(null)
  const [post, setPost] = useState<Ui['post']>(null)
  const openPost = useCallback((matchId?: string, start?: PostStart) => setPost({ matchId: matchId ?? null, start }), [])
  const editContest = useCallback((id: string, start: 'contest' | 'plan' = 'contest', result?: string) => setPost({ matchId: null, start, contestId: id, result }), [])
  const [cheer, setCheer] = useState<CheerRef | null>(null)
  const openCheer = useCallback((ref: CheerRef) => setCheer(ref), [])
  const closeCheer = useCallback(() => setCheer(null), [])
  const [contestId, setContestId] = useState<string | null>(readContestId)
  const openContest = useCallback((id: string) => setContestId(id), [])
  const closeContest = useCallback(() => {
    if (readContestId()) window.history.replaceState(null, '', matchUrl(null))
    setContestId(null)
  }, [])
  const closePost = useCallback(() => setPost(null), [])
  const [reward, setReward] = useState<{ matchId: string; before: string[] } | null>(null)
  const showReward = useCallback((matchId: string, before: string[]) => setReward({ matchId, before }), [])
  const closeReward = useCallback(() => setReward(null), [])
  const [planMatchId, setPlanMatchId] = useState<string | null>(null)
  const openPlan = useCallback((id: string) => setPlanMatchId(id), [])
  const closePlan = useCallback(() => setPlanMatchId(null), [])
  const [placeVenueId, setPlaceVenueId] = useState<string | null>(null)
  const openPlaceVenue = useCallback((id: string) => setPlaceVenueId(id), [])
  const closePlaceVenue = useCallback(() => setPlaceVenueId(null), [])

  const openMatch = useCallback((id: string) => {
    if (readMatchId()) window.history.replaceState({ matchId: id }, '', matchUrl(id))
    else window.history.pushState({ matchId: id }, '', matchUrl(id))
    setMatchId(id)
  }, [])

  const closeMatch = useCallback(() => {
    // Über einen geteilten Link geöffnet: Es gibt keinen Eintrag, zu dem man zurück könnte
    if ((window.history.state as HistoryState | null)?.matchId) window.history.back()
    else {
      window.history.replaceState(null, '', matchUrl(null))
      setMatchId(null)
    }
  }, [])

  const [teamFlow, setTeamFlow] = useState<TeamFlow | null>(null)
  const openTeamFlow = useCallback((flow: TeamFlow) => setTeamFlow(flow), [])
  const closeTeamFlow = useCallback(() => setTeamFlow(null), [])

  const [teamPageId, setTeamPageId] = useState<string | null>(readTeamPage)
  const openTeam = useCallback((id: string) => setTeamPageId(id), [])
  const closeTeam = useCallback(() => {
    // Über einen geteilten Link geöffnet: Adresse wieder auf die App setzen
    if (TEAM_PATH.test(window.location.pathname)) window.history.replaceState(null, '', matchUrl(null))
    setTeamPageId(null)
  }, [])
  const [recapSeason, setRecapSeason] = useState<number | null>(() => {
    const m = RECAP_PATH.exec(window.location.pathname)
    return m ? Number(m[1]) : null
  })
  const openRecap = useCallback((season: number) => {
    window.history.replaceState(window.history.state, '', `/rueckblick/${season}-${String((season + 1) % 100).padStart(2, '0')}${window.location.search}`)
    setRecapSeason(season)
  }, [])
  const closeRecap = useCallback(() => {
    if (RECAP_PATH.test(window.location.pathname)) window.history.replaceState(null, '', matchUrl(null))
    setRecapSeason(null)
  }, [])
  const [tourOpen, setTourOpen] = useState(shouldTour)
  const openTour = useCallback(() => setTourOpen(true), [])
  const closeTour = useCallback(() => {
    localStorage.setItem(SEEN_TOUR, '1')
    setTourOpen(false)
  }, [])
  const [searchOpen, setSearchOpen] = useState(false)
  const openSearch = useCallback(() => setSearchOpen(true), [])
  const closeSearch = useCallback(() => setSearchOpen(false), [])

  const [friendId, setFriendId] = useState<string | null>(null)
  const openFriend = useCallback((id: string) => setFriendId(id), [])
  const closeFriend = useCallback(() => setFriendId(null), [])
  const [friendsOpen, setFriendsOpen] = useState(() => FRIENDS_PATH.test(window.location.pathname))
  const openFriends = useCallback(() => setFriendsOpen(true), [])
  const closeFriends = useCallback(() => {
    if (FRIENDS_PATH.test(window.location.pathname)) window.history.replaceState(null, '', matchUrl(null))
    setFriendsOpen(false)
  }, [])
  const [teamsOpen, setTeamsOpen] = useState(false)
  const openTeams = useCallback(() => setTeamsOpen(true), [])
  const closeTeams = useCallback(() => setTeamsOpen(false), [])
  const [accountOpen, setAccountOpen] = useState(false)
  const openAccount = useCallback(() => setAccountOpen(true), [])
  const closeAccount = useCallback(() => setAccountOpen(false), [])
  const [friendLinkId, setFriendLinkId] = useState<string | null>(() => FRIEND_PATH.exec(window.location.pathname)?.[1] ?? null)
  const closeFriendLink = useCallback(() => {
    window.history.replaceState(null, '', matchUrl(null))
    setFriendLinkId(null)
  }, [])

  // Eine Mitteilung angetippt, während die App offen war: an dieselbe Stelle, ohne neu zu laden
  useEffect(
    () =>
      onPushOpen((path) => {
        const match = MATCH_PATH.exec(path)
        const contest = readContestId(path)
        if (match) openMatch(decodeURIComponent(match[1]))
        else if (contest) setContestId(contest)
        else if (FRIENDS_PATH.test(path)) setFriendsOpen(true)
        else window.location.hash = '#/crew'
      }),
    [openMatch],
  )

  const openShare = useCallback((id: string) => setShareMatchId(id), [])
  const closeShare = useCallback(() => setShareMatchId(null), [])

  // Der Bericht liegt als eigener Eintrag über dem Detail, falls eines offen ist
  const openReport = useCallback((id: string) => {
    // Wechsel zwischen Spielen eines Turniers ersetzt den Eintrag im Verlauf
    const state = { matchId: readMatchId() ?? undefined, reportMatchId: id }
    if (readReportId()) window.history.replaceState(state, '')
    else window.history.pushState(state, '')
    setReportMatchId(id)
  }, [])

  const closeReport = useCallback(() => {
    if (readReportId()) window.history.back()
    else setReportMatchId(null)
  }, [])

  const setSimulateLocation = useCallback((on: boolean) => {
    localStorage.setItem(SIMULATE_KEY, on ? '1' : '0')
    setSimulate(on)
  }, [])

  const value = useMemo(
    () => ({
      matchId,
      openMatch,
      closeMatch,
      reportMatchId,
      openReport,
      closeReport,
      shareMatchId,
      post,
      openPost,
      editContest,
      cheer,
      openCheer,
      closeCheer,
      closePost,
      contestId,
      openContest,
      closeContest,
      reward,
      showReward,
      closeReward,
      planMatchId,
      openPlan,
      closePlan,
      placeVenueId,
      openPlaceVenue,
      closePlaceVenue,
      openShare,
      closeShare,
      teamFlow,
      openTeamFlow,
      closeTeamFlow,
      teamPageId,
      openTeam,
      closeTeam,
      recapSeason,
      openRecap,
      closeRecap,
      tourOpen,
      openTour,
      closeTour,
      searchOpen,
      openSearch,
      closeSearch,
      friendId,
      openFriend,
      closeFriend,
      friendsOpen,
      openFriends,
      closeFriends,
      teamsOpen,
      openTeams,
      closeTeams,
      accountOpen,
      openAccount,
      closeAccount,
      friendLinkId,
      closeFriendLink,
      simulateLocation,
      setSimulateLocation,
    }),
    [matchId, openMatch, closeMatch, reportMatchId, openReport, closeReport, shareMatchId, openShare, closeShare, post, openPost, editContest, cheer, openCheer, closeCheer, closePost, contestId, openContest, closeContest, reward, showReward, closeReward, planMatchId, openPlan, closePlan, placeVenueId, openPlaceVenue, closePlaceVenue, teamFlow, openTeamFlow, closeTeamFlow, teamPageId, openTeam, closeTeam, recapSeason, openRecap, closeRecap, tourOpen, openTour, closeTour, searchOpen, openSearch, closeSearch, friendId, openFriend, closeFriend, friendsOpen, openFriends, closeFriends, teamsOpen, openTeams, closeTeams, accountOpen, openAccount, closeAccount, friendLinkId, closeFriendLink, simulateLocation, setSimulateLocation],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

/** Wie useUi, aber ohne Fehler ausserhalb des Providers (z. B. öffentliche Seiten) */
export function useUiOptional(): Ui | null {
  return useContext(Context)
}

export function useUi(): Ui {
  const value = useContext(Context)
  if (!value) throw new Error('useUi ausserhalb von UiProvider verwendet')
  return value
}
