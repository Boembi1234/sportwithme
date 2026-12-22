import { calendarOwner } from './calendarOwner'
import type { CalendarTeam } from './calendarTeam'
import { homeLocation } from './calendarTeam'
import { findVenue, readFixture, normalize, venueFromLocation, type CalendarEvent } from './ics'
import { findOpenPlace, located, OPEN_PLACE, placeKey } from './place'
import { findTeam } from './teamMatch'
import type { League, Sport, Team, Venue } from './types'

/**
 * Vom Kalender zum Spielplan: ordnet Termine Hallen, Gegnern und schon
 * erfassten Spielen zu. Die App zeigt damit die Vorschau, die Funktion auf dem
 * Server (supabase/functions/calendar) schreibt damit den Spielplan.
 */

export interface KnownMatch {
  id: string
  externalId?: string
  start: Date
  venueId: string
  homeTeamId: string
  awayTeamId: string
  /** Ortstext, aus dem die Halle beim letzten Abgleich entstand */
  placeText?: string
}

/** Was schon erfasst ist */
export interface Directory {
  leagues: League[]
  teams: Team[]
  venues: Venue[]
  matches: KnownMatch[]
}

export interface Spot {
  lat: number
  lng: number
  canton: string
}

export interface RowOptions {
  /** Von Hand gewählte Halle je Ortstext */
  assigned?: Record<string, string>
  /** Gefundene Standorte je Ortstext */
  spots?: Record<string, Spot | null>
  cantonOf?(lat: number, lng: number): string | null
  /** Halle in der Nähe, für Orte ohne Standort */
  base?: Venue
}

export interface CalendarRow extends CalendarEvent {
  opponent: string
  home: boolean
  /** Bekannte Halle, sonst steht in `proposal`, was anzulegen ist */
  venue: Venue | null
  proposal: { name: string; city: string; canton: string; lat: number; lng: number; approx: boolean } | null
  state: 'new' | 'moved' | 'known'
}

/** Termine mit Halle, Gegner und Stand gegenüber dem erfassten Spielplan */
export function calendarRows(events: CalendarEvent[], teamName: string, dir: Directory, options: RowOptions = {}): CalendarRow[] {
  const { assigned = {}, spots = {}, cantonOf, base } = options
  const venueById = new Map(dir.venues.map((v) => [v.id, v]))
  const halls = located(dir.venues)
  const known = new Map(dir.matches.flatMap((m) => (m.externalId ? [[m.externalId, m] as const] : [])))
  return events.map((event) => {
    const existing = event.uid ? known.get(event.uid) : undefined
    const chosen = venueById.get(assigned[event.location] ?? '')
    // Derselbe Ortstext wie beim letzten Mal: Eine von Hand gewählte Halle bleibt
    const kept = !chosen && existing?.placeText !== undefined && existing.placeText === event.location ? venueById.get(existing.venueId) : undefined
    const found = chosen ?? kept ?? findVenue(event.location, halls, event.geo)
    const canton = event.geo ? cantonOf?.(event.geo.lat, event.geo.lng) : null
    const text = event.location.trim() ? venueFromLocation(event.location) : { name: OPEN_PLACE, city: '' }
    // Ohne Koordinaten (Eishockey, Handball) oder im Ausland: denselben Ort ohne Standort wiederverwenden
    const venue = found ?? (canton ? null : (findOpenPlace(dir.venues, text.name, text.city) ?? null))
    const spot = event.geo && canton ? { ...event.geo, canton } : event.location ? spots[event.location] : null
    const proposal = venue
      ? null
      : spot
        ? { ...text, ...spot, approx: false }
        : { ...text, canton: base?.canton ?? 'ZH', lat: base?.lat ?? 47.37, lng: base?.lng ?? 8.54, approx: true }
    const state = !existing ? 'new' : existing.start.getTime() !== event.start.getTime() || (venue && venue.id !== existing.venueId) ? 'moved' : 'known'
    return { ...event, ...readFixture(event.summary, teamName), venue, proposal, state }
  })
}

/**
 * Team, dem die Termine eines Kalenders schon gehören: derselbe Link oder
 * dieselben Spiele. So legt niemand dasselbe Team ein zweites Mal an.
 */
export function ownerOf(rows: CalendarRow[], dir: Directory, link: string): { team: Team; shared: number; by: 'link' | 'games' } | null {
  const found = calendarOwner(
    rows.map((e) => ({ uid: e.uid, start: e.start, venueId: e.venue?.id })),
    dir.matches,
    dir.teams,
    link,
  )
  const team = found ? dir.teams.find((t) => t.id === found.teamId) : undefined
  return team && found ? { team, shared: found.shared, by: found.by } : null
}

/** Schon erfasstes Team zu einem Kalender: am Kalender selbst erkannt, sonst am Namen in derselben Liga */
export function knownTeam(info: CalendarTeam, sport: Sport, rows: CalendarRow[], dir: Directory, link: string): Team | undefined {
  const leagues = new Set(dir.leagues.filter((l) => l.sport === sport && normalize(l.name) === normalize(info.league)).map((l) => l.id))
  return ownerOf(rows, dir, link)?.team ?? findTeam(dir.teams.filter((t) => leagues.has(t.leagueId)), info.teamName)
}

const nameOf = (team: Team) => (team.label ? `${team.name} ${team.label}` : team.name)

/** Trägt der Kalender den Namen dieses Teams? Es darf inzwischen auch umbenannt sein. */
export function sameTeam(team: Team, info: CalendarTeam | null): boolean {
  if (!info) return false
  return normalize(team.calendarName ?? '') === normalize(info.teamName) || Boolean(findTeam([team], info.teamName, true))
}

/**
 * Darf dieser Kalender an dieses Team? Ein verbundener Kalender lässt sich nur
 * durch einen anderen Link desselben Teams ersetzen, etwa nach dem
 * Saisonwechsel. Liefert den Grund, warum nicht.
 */
export function refuseCalendar(team: Team, info: CalendarTeam | null, rows: CalendarRow[], dir: Directory, link: string): string | null {
  if (link && team.calendarUrl === link) {
    // Verbände vergeben Nummern neu: Hinter demselben Link kann ein anderes Team stehen
    if (!info || !team.calendarName || sameTeam(team, info)) return null
    return `Hinter diesem Link steht jetzt der Kalender von ${info.teamName}, nicht von ${nameOf(team)}. Heisst das Team neu so, ändere zuerst seinen Namen.`
  }
  if (!link && team.calendarUrl) return `Der Spielplan von ${nameOf(team)} kommt aus dem verbundenen Kalender.`
  const owner = ownerOf(rows, dir, link)
  if (owner && owner.team.id !== team.id) return `Diese Spiele gehören schon zu ${nameOf(owner.team)}. Tritt dort bei.`
  if (!team.calendarUrl || owner) return null
  if (sameTeam(team, info)) return null
  return `Dieser Kalender gehört zu ${info?.teamName ?? 'einem anderen Team'}, nicht zu ${nameOf(team)}. Füg das Team unter «Team hinzufügen» separat hinzu.`
}

/** Auftrag an die Datenbank (Funktion calendar_apply), die ihn ganz oder gar nicht ausführt */
export interface ImportPlan {
  /** Bestehendes Team, sonst entsteht `create` */
  team?: string
  create?: { name: string; label?: string; sport: Sport; league: string; venue?: string }
  link?: string
  calendarName?: string
  /** Neue Hallen; Spiele verweisen mit `key` darauf */
  venues: { key: string; name: string; city: string; canton: string; lat: number; lng: number; approx: boolean }[]
  /** Bekannte Orte, die jetzt einen Standort haben */
  place: ({ id: string } & Spot)[]
  games: {
    uid?: string
    start: string
    home: boolean
    /** Halle: Kennung oder `key` aus `venues` */
    venue: string
    place: string
    /** Schon erfasstes Spiel */
    match?: string
    /** Das Spiel stand bisher bei einem Platzhalter für dieses Team */
    takeSide?: boolean
    opponent?: string
    opponentName: string
  }[]
}

export interface PlanInput {
  rows: CalendarRow[]
  team?: Team
  info: CalendarTeam | null
  sport: Sport
  link: string
  spots?: Record<string, Spot | null>
  at: Date
}

/** Stellt zusammen, was sich am Spielplan ändert */
export function planImport({ rows, team, info, sport, link, spots = {}, at }: PlanInput, dir: Directory): ImportPlan {
  const league = team ? team.leagueId : dir.leagues.find((l) => l.sport === sport && normalize(l.name) === normalize(info?.league ?? ''))?.id
  const plan: ImportPlan = { ...(team ? { team: team.id } : {}), ...(link ? { link } : {}), ...(info ? { calendarName: info.teamName } : {}), venues: [], place: [], games: [] }

  const byKey = new Map<string, string>()
  const venueOf = (row: CalendarRow): string => {
    if (row.venue) {
      const spot = row.venue.approx && row.location ? spots[row.location] : null
      if (spot && !plan.place.some((p) => p.id === row.venue!.id)) plan.place.push({ id: row.venue.id, ...spot })
      return row.venue.id
    }
    const p = row.proposal!
    // «St-Léonard» und «St. Léonard» sind derselbe Ort
    const name = placeKey(p.name, p.city)
    let key = byKey.get(name)
    if (!key) {
      key = `neu:${byKey.size}`
      byKey.set(name, key)
      plan.venues.push({ key, ...p })
    }
    return key
  }

  if (!team && info) {
    const home = homeLocation(rows, info.club)
    const row = home ? rows.find((r) => r.location === home) : undefined
    plan.create = { name: info.club, ...(info.label ? { label: info.label } : {}), sport, league: info.league, ...(row ? { venue: venueOf(row) } : {}) }
  }

  const teams = new Map(dir.teams.map((t) => [t.id, t]))
  const rivals = dir.teams.filter((t) => t.id !== team?.id && t.leagueId === league && !t.guest)
  const mine = team ? dir.matches.filter((m) => m.homeTeamId === team.id || m.awayTeamId === team.id) : []
  const byUid = new Map(dir.matches.flatMap((m) => (m.externalId ? [[m.externalId, m] as const] : [])))
  const uids = new Set(rows.map((r) => r.uid))
  const times = new Set(rows.map((r) => r.start.getTime()))
  const seen = new Set<number>()

  /**
   * Beide Teams haben einen Kalender, und die Termine tragen verschiedene
   * Kennungen: Ein verschobenes Spiel käme sonst doppelt. Erkannt wird es an
   * derselben Paarung, wenn genau eines zur Wahl steht.
   */
  const twinOf = (row: CalendarRow, opponent: Team | undefined) => {
    if (!team || !opponent || row.start <= at) return undefined
    const pair = (home: boolean, m: KnownMatch) => (home ? m.homeTeamId === team.id && m.awayTeamId === opponent.id : m.awayTeamId === team.id && m.homeTeamId === opponent.id)
    const old = mine.filter((m) => m.externalId && m.start > at && pair(row.home, m) && !uids.has(m.externalId) && !times.has(m.start.getTime()))
    const open = rows.filter((r) => r.home === row.home && r.start > at && findTeam(rivals, r.opponent, true)?.id === opponent.id && !(r.uid && byUid.has(r.uid)) && !mine.some((m) => m.start.getTime() === r.start.getTime()))
    return old.length === 1 && open.length === 1 ? old[0] : undefined
  }

  for (const row of rows) {
    const time = row.start.getTime()
    let match = row.uid ? byUid.get(row.uid) : undefined
    let takeSide = false
    if (match && !mine.includes(match)) {
      // Als Gegner erfasst: Der Platzhalter wird durch das richtige Team ersetzt
      const other = teams.get(row.home ? match.homeTeamId : match.awayTeamId)
      if (!other?.opponent || other.calendarUrl) continue
      takeSide = true
    }
    // Dasselbe Team zur selben Zeit: Das Spiel ist schon erfasst
    if (!match) {
      match = mine.find((m) => m.start.getTime() === time)
      // Aus dem Kalender des Gegners: Dort wird es nachgeführt, sonst wechselte die Halle hin und her
      if (match?.externalId || seen.has(time)) continue
    }
    seen.add(time)
    const opponent = findTeam(rivals, row.opponent, true)
    match ??= twinOf(row, opponent)
    plan.games.push({
      ...(row.uid ? { uid: row.uid } : {}),
      start: row.start.toISOString(),
      home: row.home,
      venue: venueOf(row),
      place: row.location,
      ...(match ? { match: match.id } : {}),
      ...(takeSide ? { takeSide } : {}),
      ...(opponent ? { opponent: opponent.id } : {}),
      opponentName: row.opponent.trim().slice(0, 80),
    })
  }
  return plan
}

/** Rückmeldung nach dem Abgleich als Satz */
export function importMessage({ added, moved, halls }: { added: number; moved: number; halls: number }): string {
  const parts = [
    added === 1 ? '1 Spiel importiert' : added ? `${added} Spiele importiert` : '',
    moved === 1 ? `1 verschobenes${added ? '' : ' Spiel'} nachgeführt` : moved ? `${moved} verschobene${added ? '' : ' Spiele'} nachgeführt` : '',
    halls === 1 ? '1 Halle angelegt' : halls ? `${halls} Hallen angelegt` : '',
  ].filter(Boolean)
  return parts.length ? `${parts.join(', ')}.` : 'Nichts Neues im Kalender.'
}
