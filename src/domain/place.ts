import { keyWords } from './hallSearch'
import { normalize } from './ics'
import type { Venue } from './types'

/** Name für ein Spiel ohne Ortsangabe */
export const OPEN_PLACE = 'Ort offen'

/** «Halle, Ort»; ohne Ort nur der Name */
export function placeLabel(venue: Pick<Venue, 'name' | 'city'>): string {
  return [venue.name, venue.city].filter(Boolean).join(', ')
}

/**
 * Link auf die Halle in Google Maps. Mit Standort über die Koordinaten, damit
 * genau die Halle gezeigt wird; ohne Standort sucht Google nach Name und Ort.
 */
export function mapsUrl(venue: Pick<Venue, 'name' | 'city' | 'lat' | 'lng' | 'approx'>): string {
  const query = venue.approx ? placeLabel(venue) : `${venue.lat},${venue.lng}`
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

/** Hallen mit Standort: für Suche, Karte und Zuordnung aus dem Kalender */
export function located(venues: Venue[]): Venue[] {
  return venues.filter((v) => !v.approx)
}

/**
 * Bestehender Ort ohne Standort mit demselben Namen in derselben Ortschaft,
 * damit er nicht mehrfach entsteht. «Salle sportive» gibt es überall, darum
 * zählt der Ort mit.
 */
export function findOpenPlace(venues: Venue[], name: string, city = ''): Venue | undefined {
  const key = placeKey(name, city)
  return venues.find((v) => v.approx && placeKey(v.name, v.city) === key)
}

/** Gleich für «St-Léonard, Fribourg» und «St. Léonard, Fribourg» */
export function placeKey(name: string, city: string): string {
  return `${normalize(name)}|${normalize(city)}`
}

/** Lässt sich der Ort auf die Karte setzen? «Turnhalle» ohne Ortschaft meint für jede Person etwas anderes */
export function canPlace(venue: Venue): boolean {
  return Boolean(venue.approx) && venue.name !== OPEN_PLACE && (venue.city !== '' || keyWords(venue.name, '').length > 0)
}

/**
 * Anspielzeit eines Spiels, das schon gespielt ist. Ohne Zeit gilt der Mittag;
 * liegt das in der Zukunft (heute Vormittag gespielt), zwei Stunden vor jetzt,
 * aber nicht vor Mitternacht des gewählten Tages.
 */
export function playedStart(day: string, time: string, at: Date): Date {
  const start = new Date(`${day}T${time || '12:00'}`)
  if (start.getTime() <= at.getTime()) return start
  const midnight = new Date(`${day}T00:00`)
  if (midnight.getTime() > at.getTime()) return new Date(at.getTime() - 60_000)
  return new Date(Math.max(midnight.getTime(), at.getTime() - 2 * 3_600_000))
}
