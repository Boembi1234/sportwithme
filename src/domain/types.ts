export type Sport = 'unihockey' | 'fussball' | 'handball' | 'volleyball' | 'eishockey' | 'basketball'

export const SPORT_LABEL: Record<Sport, string> = {
  unihockey: 'Unihockey',
  fussball: 'Fussball',
  handball: 'Handball',
  volleyball: 'Volleyball',
  eishockey: 'Eishockey',
  basketball: 'Basketball',
}

export interface Venue {
  id: string
  name: string
  city: string
  /** Kantonskürzel, z. B. "ZH"; im Ausland die Region, z. B. "BY" */
  canton: string
  /** Land als ISO-Kürzel, fehlt bei der Schweiz */
  country?: string
  kind: 'halle' | 'stadion'
  lat: number
  lng: number
  custom?: boolean
  /** Nur als Text bekannt, ohne Standort: nicht auf der Karte, zählt nicht für die Sammlung */
  approx?: boolean
}

export interface League {
  id: string
  sport: Sport
  name: string
}

/** Liga eines Teams, das nur mit Name und Sportart angelegt wurde */
export const OPEN_LEAGUE = 'Liga offen'

/** Liganame für die Anzeige; die offene Liga bleibt leer */
export function leagueName(league: Pick<League, 'name'> | undefined): string {
  return !league || league.name === OPEN_LEAGUE ? '' : league.name
}

export interface Team {
  id: string
  name: string
  leagueId: string
  venueId: string | null
  /** Bezeichnung innerhalb des Vereins, z. B. "Herren 2" */
  label?: string
  /** Von einer Nutzerin oder einem Nutzer erfasst, nicht aus Verbandsdaten */
  custom?: boolean
  /** Kalender-Abo des Verbands, aus dem der Spielplan kommt */
  calendarUrl?: string
  /** So heisst das Team im Kalender */
  calendarName?: string
  /** Letzter gelungener Abgleich mit dem Kalender */
  calendarSyncedAt?: string
  /** Der letzte Abgleich ist gescheitert */
  calendarFailed?: boolean
  /** Nur als Gegner aus einem Spielplan angelegt, bis jemand das Team selbst hinzufügt */
  opponent?: boolean
  /** Wappen als Bildadresse */
  crestUrl?: string
  /** Vereinsfarbe als Hex-Wert */
  color?: string
  /** Code für den Team-Link /t/:code */
  inviteCode?: string
  /** Wer das Team erfasst hat; ohne besondere Rechte */
  createdBy?: string
  /** Gast-Team für einzelne Spiele (Plausch, Firmenliga); nicht unter «Meine Teams» */
  guest?: boolean
}

/** Platz im Kader: mit Konto (userId) oder nur als Name, bis die Person dabei ist */
export interface RosterSpot {
  id: string
  teamId: string
  userId: string | null
  /** Angezeigter Name; bei Plätzen mit Konto der Profilname */
  name: string
  number?: number
  position?: string
  role: 'player' | 'coach'
}

/** Stimme für den Spieler des Spiels */
export interface PotmVote {
  matchId: string
  voterId: string
  nomineeId: string
}

/** Offene Freundschaftsanfragen */
export interface FriendRequests {
  /** Wer mich angefragt hat */
  incoming: User[]
  /** Wen ich angefragt habe */
  outgoing: string[]
}

/** Treffer der Suche */
export interface SearchHit {
  kind: 'person' | 'team' | 'club'
  id: string
  title: string
  subtitle?: string
  sport?: Sport
  status: 'friend' | 'requested' | 'incoming' | 'member' | 'none'
}

/** Art eines Spiels; ausser «league» selbst erfasst */
export type MatchKind = 'league' | 'cup' | 'friendly' | 'tournament' | 'pickup'

export interface MatchResult {
  home: number
  away: number
  /** z. B. "n.V." */
  note?: string
}

export interface Match {
  id: string
  leagueId: string
  homeTeamId: string
  awayTeamId: string
  venueId: string
  /** Anspielzeit als ISO-Zeitstempel */
  start: string
  result?: MatchResult
  /** Kennung beim Verband, z. B. aus dem Kalender-Abo; erkennt verschobene Spiele */
  externalId?: string
  /** Wer das Resultat aus einem Spielbericht übernommen hat */
  resultBy?: string
  /** Verbandsresultat oder bestätigt: confirmed; aus einem Bericht: reported */
  resultStatus?: ResultStatus
  /** Ohne Angabe ein Meisterschaftsspiel */
  kind?: MatchKind
  /** Wer das Spiel selbst erfasst hat */
  createdBy?: string
}

export interface User {
  id: string
  name: string
  initials: string
  /** Teams, in denen die Person selbst spielt */
  teamIds: string[]
  isMe?: boolean
  avatarUrl?: string
  /** Nur über ein gemeinsames Team in der Liste, ohne Freundschaft */
  viaTeam?: boolean
  /** Ich folge der Person, ohne Freundschaft; sie sieht von mir nichts */
  followed?: boolean
}

/** Person, mit der ich noch nicht verbunden bin: aus den Vorschlägen oder der Suche */
export interface Person {
  user: User
  /** Öffentlichen Profilen kann man ohne Anfrage folgen */
  isPublic: boolean
  /** Gemeinsame Freunde */
  mutualIds: string[]
}

/** Zusage "Ich gehe hin" */
export interface Attendance {
  userId: string
  matchId: string
}

export interface CheckIn {
  userId: string
  matchId: string
  at: string
  /** Was ich als Fan dazu schreibe */
  note?: string
  /** Foto vom Stadion oder Selfie: Adresse des Bilds oder Data-URL */
  photo?: string
}

/** Was zu einem Check-in gepostet wird */
export interface CheckInPost {
  note?: string
  /** Bestehende Bildadresse behalten, neue Data-URL hochladen, ohne Angabe kein Foto */
  photo?: string
}

/** Was eine Spielerin oder ein Spieler nach dem eigenen Spiel festhält */
export interface MatchReport {
  userId: string
  matchId: string
  at: string
  /** Persönliche Werte, Schlüssel je Sportart aus `REPORT_STATS` */
  stats: Record<string, number>
  /** Für welches Team gespielt wurde; bleibt gültig, wenn die Person das Team verlässt */
  teamId?: string
  note?: string
  /** Foto zum Spiel: Adresse des Bilds oder Data-URL */
  photo?: string
  /** Resultat aus Sicht des Berichts, falls kein offizielles vorliegt */
  result?: MatchResult
}

/** Applaus gilt dem Beitrag zu einem Spiel, nicht einem einzelnen Bericht */
export interface Applause {
  userId: string
  matchId: string
}

/** Mein Wettkampf in irgendeiner Sportart, ohne Team in der App: zuerst angekündigt oder gleich mit Resultat */
export interface Contest {
  id: string
  userId: string
  /** Freier Text, z. B. «Schwingen» */
  sport: string
  /** Name des Wettkampfs, z. B. «Hallenschwinget Brunegg» */
  event: string
  /** Kalendertag, z. B. «2026-12-19» */
  day: string
  /** Wann gepostet */
  at: string
  /** Startzeit, z. B. «08:30» */
  start?: string
  /** Freier Text, z. B. «3. Rang, 56.25 Punkte»; fehlt, solange der Wettkampf nur angekündigt ist */
  result?: string
  /** Foto, Satz und Begleitung sehen nur Freunde */
  note?: string
  photo?: string
  withIds: string[]
  /** Wer applaudiert hat */
  applause: string[]
  comments: Omit<Comment, 'matchId'>[]
  /** Wer vor dem Start anfeuert. Fehlt in Zwischenspeichern älterer Versionen */
  cheers?: ContestCheer[]
}

/** Anfeuern vor dem Start; den Satz lesen nur Freunde */
export interface ContestCheer {
  id: string
  userId: string
  body?: string
}

export type InvitationStatus = 'open' | 'going' | 'declined'

/** Ältere Antworten «maybe» (Vielleicht) gelten als offen; es gibt nur noch Zusagen und Absagen */
export function invitationStatus(raw: string | null | undefined): InvitationStatus {
  return raw === 'going' || raw === 'declined' ? raw : 'open'
}

/** Einladung an ein Spiel, von einer Person an eine andere */
export interface Invitation {
  fromUserId: string
  toUserId: string
  matchId: string
  status: InvitationStatus
}

/** Abmachung: wer ein Spiel vorschlägt, legt einen Treffpunkt fest; die Eingeladenen stehen in `Invitation` */
export interface Meetup {
  fromUserId: string
  matchId: string
  /** Treffpunkt und Zeit, z. B. «18:30 beim Haupteingang» */
  note?: string
}

export type TeamInviteStatus = 'open' | 'joined' | 'declined'

/** Einladung an eine Person, einem Team als Mitspielerin oder Mitspieler beizutreten */
export interface TeamInvite {
  teamId: string
  fromUserId?: string
  toUserId: string
  status: TeamInviteStatus
}

export type PlayerStatus = 'plays' | 'out' | 'maybe'

/** «Ich spiele heute»: Ansage einer Spielerin oder eines Spielers zu einem Spiel */
export interface MatchPlayer {
  userId: string
  matchId: string
  teamId?: string
  status: PlayerStatus
  at: string
}

/** Kommentar im Verlauf eines Spiels */
export interface Comment {
  id: string
  matchId: string
  userId: string
  body: string
  at: string
}

/** Anfeuern für jemanden, der spielt; den Satz lesen nur Freunde */
export interface Cheer {
  matchId: string
  fromId: string
  toId: string
  /** Kennung des Satzes, fürs Melden */
  id?: string
  body?: string
}

/** «Resultat stimmt nicht?»: der Stand, den jemand für richtig hält */
export interface ResultFlag {
  matchId: string
  userId: string
  home: number
  away: number
}

/** Was man melden kann */
export type FlagTarget = 'report' | 'check_in' | 'comment' | 'profile' | 'contest'

export type ResultStatus = 'none' | 'reported' | 'confirmed'
