import type { Contest, FriendRequests, MatchKind, PotmVote, RosterSpot, SearchHit, Person, Cheer, Comment, FlagTarget, MatchPlayer, ResultFlag, CheckInPost, Meetup, Sport, TeamInvite, Applause, Attendance, Invitation, InvitationStatus, CheckIn, League, Match, MatchReport, MatchResult, Team, User, Venue } from '../domain/types'

/** Was die angemeldete Person in einem Spielbericht festhält */
/** Eigener Wettkampf, ohne `result` erst angekündigt; `id` von einem bestehenden ändert ihn */
export interface ContestInput extends Pick<Contest, 'sport' | 'event' | 'day' | 'start' | 'result' | 'note' | 'photo' | 'withIds'> {
  id?: string
}

export interface ReportInput {
  stats: Record<string, number>
  note?: string
  /** Bestehende Bildadresse behalten, neue Data-URL hochladen, ohne Angabe kein Foto */
  photo?: string
  result?: MatchResult
}

export interface VenueInput {
  name: string
  city: string
  canton: string
  kind: Venue['kind']
  lat: number
  lng: number
  /** Ort ohne Standort, siehe `Venue.approx` */
  approx?: boolean
}

/** Standort für eine Halle, die bisher nur als Text bekannt war */
export interface PlaceInput {
  lat: number
  lng: number
  canton: string
  /** Ort, falls er bei der Halle noch fehlt */
  city?: string
}

export interface TeamInput {
  /** Name des Vereins */
  name: string
  label?: string
  sport: Sport
  /** Name der Liga; eine unbekannte Liga wird angelegt */
  league: string
  venueId: string | null
}

export interface FixtureInput {
  /** Name des Gegners; ein unbekannter Gegner wird als Team angelegt */
  opponent: string
  home: boolean
  start: string
  venueId: string
  /** Kennung beim Verband; ein bekanntes Spiel wird nachgeführt statt doppelt erfasst */
  externalId?: string
}

/** Spielplan aus einem Kalender: `link` verbindet ihn, `text` übernimmt eine Datei einmalig */
export interface CalendarImport {
  /** Fehlt das Team, wird es am Kalender erkannt oder angelegt */
  teamId?: string
  sport: Sport
  link?: string
  text: string
  /** Von Hand gewählte Halle je Ortstext */
  assigned?: Record<string, string>
}

export interface CalendarResult {
  teamId: string
  added: number
  /** Bekannte Spiele mit neuer Zeit oder Halle */
  moved: number
  /** Neu angelegte Hallen */
  halls: number
}

/** Ein selbst erfasstes Spiel ausserhalb des Spielplans («Anderes Spiel») */
export interface OtherMatchInput {
  /** Mein Team; fehlt es, wird `newTeam` als Gast-Team angelegt */
  teamId?: string
  /** Team, für das ich einmalig spiele, z. B. beim Freund oder in der Firmenliga */
  newTeam?: { name: string; sport: Sport }
  /** Name des Gegners als freier Text */
  opponent: string
  /** Anspielzeit als ISO-Zeitstempel */
  start: string
  venueId: string
  kind: MatchKind
  home: boolean
}

/** Was Mitglieder an einem Team ändern */
export interface TeamPatch {
  name?: string
  label?: string
  color?: string | null
  /** Neue Data-URL hochladen, null entfernt das Wappen */
  crest?: string | null
}

/** Vorschau eines Team-Links, auch ohne Konto */
export interface TeamPreview {
  teamId: string
  name: string
  label?: string
  league: string
  sport: string
  crestUrl?: string
  color?: string
  roster: number
  claimed: number
}

export interface FixtureResult {
  added: number
  /** Bekannte Spiele mit neuer Zeit oder Halle */
  moved: number
}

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
  getReports(): Promise<MatchReport[]>
  getApplause(): Promise<Applause[]>
  getInvitations(): Promise<Invitation[]>
  /** Abmachungen, an denen ich beteiligt bin */
  getMeetups(): Promise<Meetup[]>
  /** Treffpunkt meiner Abmachung zu einem Spiel festlegen */
  setMeetupNote(matchId: string, note: string): Promise<Meetup[]>

  /** Zusage "Ich gehe hin" der angemeldeten Person setzen oder zurücknehmen */
  setAttendance(matchId: string, going: boolean): Promise<Attendance[]>
  /** Angemeldete Person an einem Spiel einchecken */
  /** Einchecken; mit `post` Foto und Notiz dazu, auch nachträglich */
  checkIn(matchId: string, at: Date, post?: CheckInPost): Promise<CheckIn[]>
  /** Spielbericht der angemeldeten Person anlegen oder ersetzen */
  saveReport(matchId: string, input: ReportInput, at: Date): Promise<MatchReport[]>
  /** Dem Beitrag zu einem Spiel applaudieren oder den Applaus zurücknehmen */
  setApplause(matchId: string, on: boolean): Promise<Applause[]>
  /** Freunde an ein Spiel einladen */
  invite(matchId: string, userIds: string[]): Promise<Invitation[]>
  /** Auf die Einladung einer Person antworten */
  /** Antwort auf eine Einladung; «going» meldet mich auch an, alles andere ab */
  answerInvitation(matchId: string, fromUserId: string, status: InvitationStatus): Promise<Invitation[]>
  /** Der Abmachung eines Freundes beitreten, auch ohne Einladung */
  joinMeetup(matchId: string, organizerId: string): Promise<Invitation[]>
  /** Nur Demo: lässt eingeladene Freunde antworten, weil es kein Backend gibt */
  demoReplies?(matchId: string): Promise<Invitation[]>
  getTeamInvites(): Promise<TeamInvite[]>
  /** Eine fehlende Halle erfassen */
  createVenue(input: VenueInput): Promise<Venue>
  /** Halle auf die Karte setzen oder ihren Standort korrigieren; gilt für alle */
  placeVenue(venueId: string, place: PlaceInput): Promise<void>
  /** Ein Team erfassen; der Verein entsteht mit seinem ersten Team */
  createTeam(input: TeamInput): Promise<Team>
  /** Festhalten, ob die angemeldete Person in einem Team spielt */
  setMyTeam(teamId: string, member: boolean): Promise<void>
  /** Spiele eines Teams erfassen oder nachführen */
  addFixtures(teamId: string, fixtures: FixtureInput[]): Promise<FixtureResult>
  /** Spielplan aus einem Kalender holen und den Link am Team hinterlegen */
  importCalendar(input: CalendarImport): Promise<CalendarResult>
  /** Eigene Teams mit ihrem Kalender abgleichen: was fällig ist, mit `now` sofort */
  syncCalendars(teamIds: string[], now?: boolean): Promise<{ added: number; moved: number; failed: number }>
  inviteToTeam(teamId: string, userIds: string[]): Promise<TeamInvite[]>
  /** Auf die Einladung in ein Team antworten; beitreten heisst dort spielen */
  answerTeamInvite(teamId: string, join: boolean): Promise<void>
  /** Nur mit Konto: Profil einer Person, z. B. aus einem Freundes-Link */
  getProfile?(userId: string): Promise<User | null>
  /** Nur Demo: lässt eingeladene Teamkollegen antworten */
  demoTeamReplies?(teamId: string): Promise<TeamInvite[]>
  /** Wer zu welchem Spiel angesagt hat, ob er oder sie spielt */
  getMatchPlayers(): Promise<MatchPlayer[]>
  /** «Ich spiele heute» setzen oder zurücknehmen */
  setPlaying(matchId: string, teamId: string | null, plays: boolean): Promise<MatchPlayer[]>
  getComments(): Promise<Comment[]>
  addComment(matchId: string, body: string): Promise<Comment[]>
  deleteComment(id: string): Promise<Comment[]>
  /** Wettkämpfe von mir und den Leuten, die ich kenne */
  getContests(): Promise<Contest[]>
  saveContest(input: ContestInput, at: Date): Promise<Contest[]>
  deleteContest(id: string): Promise<Contest[]>
  /** Mich als Begleitung aus einem fremden Eintrag nehmen */
  leaveContest(id: string): Promise<Contest[]>
  applaudContest(id: string, on: boolean): Promise<Contest[]>
  commentContest(id: string, body: string): Promise<Contest[]>
  deleteContestComment(commentId: string): Promise<Contest[]>
  /** Vor dem Start anfeuern, mit oder ohne Satz */
  cheerContest(id: string, on: boolean, body?: string): Promise<Contest[]>
  getCheers(): Promise<Cheer[]>
  /** Eine Person an einem Spiel anfeuern, mit oder ohne Satz */
  setCheer(matchId: string, toId: string, on: boolean, body?: string): Promise<Cheer[]>
  getResultFlags(): Promise<ResultFlag[]>
  /** «Resultat stimmt nicht?» mit dem richtigen Stand */
  flagResult(matchId: string, home: number, away: number): Promise<void>
  /** Eigenen Spielbericht löschen */
  deleteReport(matchId: string): Promise<MatchReport[]>
  /** Personen, die ich blockiert habe */
  getBlocks(): Promise<string[]>
  /** Person blockieren; beendet eine Freundschaft */
  block(userId: string, on: boolean): Promise<string[]>
  /** Beitrag, Kommentar oder Profil melden */
  reportContent(target: FlagTarget, id: string, reason?: string): Promise<void>
  /** Eigenen Namen oder eigenes Foto ändern */
  updateProfile(input: { name?: string; avatar?: string | null }): Promise<void>
  /** Nur mit Konto: Code für den eigenen Einladungs-Link /i/:code */
  getInviteCode?(): Promise<string>
  /** Geheimer Schlüssel fürs Kalender-Abo; `renew` macht den alten ungültig */
  calendarFeedToken?(renew?: boolean): Promise<string>
  /** Nur mit Konto: Einladung annehmen; gibt die einladende Person zurück */
  acceptInvite?(code: string): Promise<string>
  /** Nur mit Konto: Rückmeldung aus der Testphase senden */
  sendFeedback?(body: string, screen: string): Promise<void>
  /** Nur mit Konto: heutigen Nutzungstag melden (einmal pro Tag) */
  markUsageDay?(): Promise<void>
  /** Nur mit Konto: Konto mit allen Daten löschen */
  deleteAccount?(): Promise<void>
  /** Kader aller Teams, die ich sehe */
  getRoster(): Promise<RosterSpot[]>
  /** Einen Namen in den Kader eintragen */
  addSpot(teamId: string, spot: { name: string; number?: number; position?: string }): Promise<RosterSpot[]>
  /** Nummer, Position oder Name eines Kaderplatzes ändern */
  updateSpot(id: string, patch: { name?: string; number?: number | null; position?: string | null }): Promise<RosterSpot[]>
  removeSpot(id: string): Promise<RosterSpot[]>
  /** Kaderplätze ohne Konto, denen ich folge */
  getSpotFollows(): Promise<string[]>
  followSpot(id: string, on: boolean): Promise<string[]>
  /** Team-Link einlösen; mit Platz übernimmt man ihn. Gibt das Team zurück */
  joinTeam(code: string, spotId?: string): Promise<string>
  /** Team-Link ohne Konto ansehen */
  teamPreview?(code: string): Promise<TeamPreview | null>
  /** Name, Farbe und Wappen eines Teams ändern; das dürfen alle, die dort spielen */
  updateTeam(teamId: string, patch: TeamPatch): Promise<void>
  getPotmVotes(): Promise<PotmVote[]>
  /** Für den Spieler des Spiels stimmen; null nimmt die Stimme zurück */
  votePotm(matchId: string, nomineeId: string | null): Promise<PotmVote[]>
  /** Offene Freundschaftsanfragen in beide Richtungen */
  getFriendRequests(): Promise<FriendRequests>
  /** Freundschaft anfragen; gibt zurück, ob sie schon gilt */
  requestFriend(userId: string): Promise<'pending' | 'accepted'>
  answerFriend(userId: string, accept: boolean): Promise<void>
  /** Freundschaft beenden, in beide Richtungen */
  removeFriend(userId: string): Promise<void>
  /** Freunde von Freunden, die meisten gemeinsamen zuerst */
  getSuggestions(): Promise<Person[]>
  /** Eine Person, mit der ich nicht verbunden bin; null, wenn es sie für mich nicht gibt */
  getPerson(userId: string): Promise<Person | null>
  /** Einem öffentlichen Profil folgen oder nicht mehr folgen */
  follow(userId: string, on: boolean): Promise<void>
  /** Wer mir folgt */
  getFollowers(): Promise<User[]>
  /** Jemandem das Folgen beenden */
  removeFollower(userId: string): Promise<void>
  /** Personen, Teams und Vereine suchen */
  search(query: string): Promise<SearchHit[]>
  /** Ein Spiel ausserhalb des Spielplans erfassen; gibt die Spiel-ID zurück */
  createMatch(input: OtherMatchInput): Promise<string>
  /** Lokalen Zustand auf die Ausgangsdaten zurücksetzen */
  reset(): Promise<void>
}

/** Liga für Gast-Teams, je Sportart eine */
export const FREE_LEAGUE = 'Freizeit'
