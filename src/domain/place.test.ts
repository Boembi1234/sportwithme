import { describe, expect, it } from 'vitest'
import { findOpenPlace, located, mapsUrl, placeLabel, playedStart } from './place'
import type { Venue } from './types'

const hall: Venue = { id: 'a', name: 'Sporthalle Hardau', city: 'Zürich', canton: 'ZH', kind: 'halle', lat: 47.38, lng: 8.5 }
const open: Venue = { id: 'b', name: 'Sportplatz Buchholz', city: '', canton: 'ZH', kind: 'halle', lat: 47.37, lng: 8.54, approx: true }

describe('Orte ohne Standort', () => {
  it('zeigt ohne Ort nur den Namen', () => {
    expect(placeLabel(hall)).toBe('Sporthalle Hardau, Zürich')
    expect(placeLabel(open)).toBe('Sportplatz Buchholz')
  })

  it('lässt sie in der Hallensuche weg und findet sie über den Namen wieder', () => {
    expect(located([hall, open])).toEqual([hall])
    expect(findOpenPlace([hall, open], ' sportplatz  buchholz')).toBe(open)
    expect(findOpenPlace([hall, open], 'Sporthalle Hardau')).toBeUndefined()
  })
})

describe('playedStart', () => {
  it('nimmt die angegebene Zeit, ohne Zeit den Mittag', () => {
    const at = new Date('2026-12-17T18:00')
    expect(playedStart('2026-12-17', '10:30', at)).toEqual(new Date('2026-12-17T10:30'))
    expect(playedStart('2026-12-16', '', at)).toEqual(new Date('2026-12-16T12:00'))
  })

  it('legt ein Spiel von heute Vormittag nicht in die Zukunft', () => {
    const at = new Date('2026-12-17T10:00')
    expect(playedStart('2026-12-17', '', at)).toEqual(new Date('2026-12-17T08:00'))
    expect(playedStart('2026-12-17', '', new Date('2026-12-17T01:00'))).toEqual(new Date('2026-12-17T00:00'))
  })

  it('bleibt auch mit einer späteren Zeit in der Vergangenheit', () => {
    const at = new Date('2026-12-17T10:00')
    expect(playedStart('2026-12-17', '20:00', at).getTime()).toBeLessThanOrEqual(at.getTime())
    expect(playedStart('2026-12-18', '', at).getTime()).toBeLessThan(at.getTime())
  })
})

describe('Google-Maps-Link', () => {
  it('zeigt Hallen mit Standort über die Koordinaten', () => {
    expect(mapsUrl({ name: 'Sporthalle Heuel', city: 'Rümlang', lat: 47.45, lng: 8.53 })).toBe('https://www.google.com/maps/search/?api=1&query=47.45%2C8.53')
  })
  it('sucht Hallen ohne Standort nach Name und Ort', () => {
    expect(mapsUrl({ name: 'Site sportif St-Léonard', city: 'Fribourg', lat: 47.37, lng: 8.54, approx: true })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Site%20sportif%20St-L%C3%A9onard%2C%20Fribourg',
    )
  })
})
