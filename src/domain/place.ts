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

/** Bestehender Ort ohne Standort mit demselben Namen, damit er nicht mehrfach entsteht */
export function findOpenPlace(venues: Venue[], name: string): Venue | undefined {
  const key = normalize(name)
  return venues.find((v) => v.approx && normalize(v.name) === key)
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
