import { metres } from './geo'
import type { Venue } from './types'

export interface CalendarEvent {
  start: Date
  summary: string
  location: string
  /** Koordinaten des Orts, falls der Kalender sie mitliefert */
  geo?: { lat: number; lng: number }
  /** Eindeutige Kennung des Termins beim Anbieter, z. B. die Spielnummer */
  uid?: string
  /** Liga, falls der Kalender sie je Spiel nennt, z. B. «NLA Frauen» */
  league?: string
  /** Kurzer Zusatz in Klammern am Ende des Titels, meist die Liga */
  tag?: string
}

function unescape(value: string) {
  return value.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()
}

function parseDate(value: string): Date | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim())
  if (!m) return null
  const [y, mo, d, h, mi] = [m[1], m[2], m[3], m[4] ?? '12', m[5] ?? '00'].map(Number)
  return m[7] ? new Date(Date.UTC(y, mo - 1, d, h, mi)) : swissTime(y, mo, d, h, mi)
}

/** Letzter Sonntag eines Monats um 01:00 UTC: Dann stellt Europa die Uhr um */
function clockChange(year: number, month: number): number {
  const last = new Date(Date.UTC(year, month, 0, 1))
  return last.getTime() - last.getUTCDay() * 86_400_000
}

/**
 * Zeiten ohne «Z» sind Schweizer Zeit, so führen sie die Verbände. Der
 * Abgleich läuft auf einem Server in UTC, darum zählt nicht die Uhr des Geräts.
 */
function swissTime(y: number, mo: number, d: number, h: number, mi: number): Date {
  const winter = Date.UTC(y, mo - 1, d, h - 1, mi)
  const summer = winter - 3_600_000
  return new Date(summer >= clockChange(y, 3) && summer < clockChange(y, 10) ? summer : winter)
}

/** Liest die Termine aus einer Kalenderdatei (iCalendar, .ics) */
export function parseCalendar(text: string): CalendarEvent[] {
  // Umbrochene Zeilen beginnen mit Leerzeichen oder Tabulator
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const events: CalendarEvent[] = []
  let current: Partial<CalendarEvent> | null = null
  let hallName = ''
  // basketplan vergibt die UID bei jedem Abruf neu; die Spielnummer bleibt
  let fixedUid = ''
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') current = {}
    else if (line === 'END:VEVENT') {
      if (current?.start && current.summary) {
        let location = current.location ?? ''
        if (hallName) {
          const city = (location.split(',').pop() ?? '').trim().replace(/^\d{4}\s+/, '')
          location = city ? `${hallName}, ${city}` : hallName
        }
        events.push({ ...current, start: current.start, summary: current.summary, location, ...(fixedUid ? { uid: fixedUid } : {}) })
      }
      current = null
      hallName = ''
      fixedUid = ''
    } else if (current) {
      const colon = line.indexOf(':')
      if (colon < 0) continue
      const name = line.slice(0, colon).split(';')[0].toUpperCase()
      const value = line.slice(colon + 1)
      if (name === 'DTSTART') current.start = parseDate(value) ?? undefined
      // Liga in Klammern am Ende gehört nicht zum Teamnamen: «A - B (NLA)»
      if (name === 'SUMMARY') {
        let text = unescape(value)
        // Basketball (basketplan): «Basketplan:26-10768 ProBasket: MixU14M  'Heim' <-> 'Gast'»
        // Die Liga kann aus mehreren Wörtern bestehen: «SWB: U18M Championnat national 'A' <-> 'B'»
        const bp = /^Basketplan:(\S+)\s+(?:[^:']+:\s+)?([^']+?)\s+'(.+?)'\s*<->\s*'(.+?)'\s*$/.exec(text)
        if (bp) {
          fixedUid = `basketplan-${bp[1]}`
          current.summary = `${bp[3].trim()} - ${bp[4].trim()}`
          current.tag = bp[2]
          continue
        }
        // Handball: Liga-Code vorne, «QHL-01 - Pfadi Winterthur - HSC Suhr Aarau»
        const code = /^([A-Z0-9ÄÖÜ]{1,8})-\d{1,3}\s+-\s+(.+\s-\s.+)$/.exec(text)
        if (code) text = code[2]
        const tag = /\s+\(([^()]{1,12})\)$/.exec(text)
        current.summary = tag ? text.slice(0, tag.index) : text
        // Eishockey (SIHF): «EHC Kloten - ZSC Lions (U18-Elit)»
        if (tag || code) current.tag = tag ? tag[1] : code![1]
      }
      if (name === 'LOCATION') {
        const text = unescape(value)
        // basketplan: «'Kantonsschule Frauenfeld 1' (B) Sternwartestrasse 5 / 8500 Frauenfeld»
        const bp = /^'(.+?)'(?:\s*\([^)]*\))?\s*(.*?)\s*\/\s*(\d{4}\s+.+)$/.exec(text)
        current.location = bp ? [bp[1].replace(/\s+\d$/, ''), bp[2], bp[3]].filter(Boolean).join(', ') : text
      }
      if (name === 'DESCRIPTION') {
        // Volleyball (VolleyManager): Halle und Liga stehen in der Beschreibung, LOCATION ist nur die Adresse
        const hall = /Halle:\s*(.+?)\s*(?:\\n|$)/.exec(value)
        if (hall) hallName = unescape(hall[1]).replace(/\s+\d(?:-\d)?$/, '')
        const league = /Liga:\s*(?:#\d+\s*\|\s*)?([^|\\]+?)\s*\|\s*(♀|♂)/.exec(value)
        if (league) current.league = `${league[1]} ${league[2] === '♀' ? 'Frauen' : 'Männer'}`
      }
      if (name === 'UID') current.uid = value.trim()
      if (name === 'GEO') {
        const [lat, lng] = value.split(/[;,]/).map(Number)
        if (Number.isFinite(lat) && Number.isFinite(lng)) current.geo = { lat, lng }
      }
    }
  }
  return events.sort((a, b) => a.start.getTime() - b.start.getTime())
}

// Vereinskürzel und allgemeine Hallenwörter sagen nichts darüber, welcher Verein oder welche Halle gemeint ist
const FILLER = new Set(['fc', 'uhc', 'hc', 'vbc', 'sc', 'tv', 'bsc', 'sg', 'sv', 'the', 'der', 'die', 'und', 'sporthalle', 'turnhalle', 'halle', 'dreifachsporthalle', 'mehrzweckhalle', 'sportanlage', 'sportzentrum', 'stadion', 'arena', 'stiftung'])

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function tokens(text: string) {
  return normalize(text).split(' ').filter((t) => t.length > 1 && !FILLER.has(t))
}

/** Anteil der Wörter von `a`, die in `b` vorkommen */
function overlap(a: string, b: string) {
  const ta = tokens(a)
  const tb = new Set(tokens(b))
  return ta.length === 0 ? 0 : ta.filter((t) => tb.has(t)).length / ta.length
}

/** Teilt «Heim - Gast» und sagt, welche Seite das eigene Team ist */
export function readFixture(summary: string, teamName: string): { opponent: string; home: boolean } {
  const parts = summary.split(/\s+(?:-|–|—|vs\.?|gegen|:)\s+/i).map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return { opponent: summary.trim(), home: true }
  const [first, second] = parts
  const home = overlap(teamName, first) >= overlap(teamName, second)
  return { opponent: home ? second : first, home }
}

/** Liegt eine bekannte Halle so nahe, ist es dieselbe */
const SAME_PLACE_M = 150
/** Bis zu dieser Distanz genügt ein gemeinsames Wort im Namen («Buchholz») */
const NEARBY_M = 1000

/** Sucht die Halle zu einem Termin: zuerst über die Koordinaten, sonst über den Ortstext */
export function findVenue(location: string, venues: Venue[], geo?: { lat: number; lng: number }): Venue | null {
  if (geo) {
    // Koordinaten verschiedener Quellen liegen oft einige hundert Meter auseinander
    const near = venues
      .map((venue) => ({ venue, d: metres(venue, geo) }))
      .filter((v) => v.d < SAME_PLACE_M || (v.d < NEARBY_M && overlap(v.venue.name, location) > 0))
      .sort((a, b) => a.d - b.d)[0]
    if (near) return near.venue
  }
  if (!location.trim()) return null
  const text = normalize(location)
  let best: Venue | null = null
  let bestScore = 0
  for (const venue of venues) {
    const name = normalize(venue.name)
    // Ganzer Hallenname im Ortstext zählt voll, sonst der Anteil gemeinsamer Wörter
    let score = text.includes(name) ? 1 : overlap(venue.name, location)
    if (text.includes(normalize(venue.city))) score += 0.25
    if (score > bestScore) {
      best = venue
      bestScore = score
    }
  }
  return bestScore >= 1 ? best : null
}

/** Strasse mit Hausnummer aus einem Ortstext wie «Turnhalle, Sportweg 5, 8610 Uster» */
export function streetFromLocation(location: string): string | undefined {
  return location
    .split(',')
    .slice(1)
    .map((p) => p.trim())
    .find((p) => /^\p{L}[\p{L}\s.'’-]+\s\d+\s?[a-z]?$/u.test(p))
}

/** Halle aus einem Ortstext wie «Unihoc Arena, Biglen» */
export function venueFromLocation(location: string): { name: string; city: string } {
  const parts = location.split(',').map((p) => p.trim()).filter((p) => p && !/^(schweiz|suisse|svizzera|switzerland|ch)$/i.test(p))
  if (parts.length >= 2) {
    // Strasse oder Postleitzahl vor dem Ort weglassen
    const city = parts[parts.length - 1].replace(/^\d{4}\s+/, '')
    return { name: parts[0], city }
  }
  // Ohne Komma: Der Ort steht oft am Ende des Namens («Dreifachsporthalle Kantonsschule Zug»)
  const words = location.trim().split(/\s+/)
  // «Forum Sumiswald AG»: Die Rechtsform ist kein Ort
  while (words.length > 2 && /^(ag|sa|gmbh|sàrl)$/i.test(words[words.length - 1])) words.pop()
  return { name: location.trim(), city: words.length > 1 ? words[words.length - 1] : location.trim() }
}
