import { describe, expect, it } from 'vitest'
import { findVenue, parseCalendar, readFixture, venueFromLocation } from './ics'
import type { Venue } from './types'

const venue = (id: string, name: string, city: string): Venue => ({ id, name, city, canton: 'ZH', kind: 'halle', lat: 47, lng: 8 })

describe('Kalender-Import', () => {
  it('liest Termine mit umbrochenen Zeilen, Zeitzone und maskierten Kommas', () => {
    const events = parseCalendar(
      [
        'BEGIN:VCALENDAR',
        'BEGIN:VEVENT',
        'DTSTART;TZID=Europe/Zurich:20270116T180000',
        'SUMMARY:UHC Uster - UHC Pfannen',
        ' stiel Egg',
        'LOCATION:Sporthalle Buchholz\\, Uster',
        'END:VEVENT',
        'BEGIN:VEVENT',
        'DTSTART:20270109T160000Z',
        'SUMMARY:Training',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n'),
    )
    expect(events).toHaveLength(2)
    expect(events[1].summary).toBe('UHC Uster - UHC Pfannenstiel Egg')
    expect(events[1].location).toBe('Sporthalle Buchholz, Uster')
    expect(events[1].start.toISOString()).toBe('2027-01-16T17:00:00.000Z')
    expect(events[0].start.toISOString()).toBe('2027-01-09T16:00:00.000Z')
  })

  it('erkennt Gegner sowie Heim oder Auswärts', () => {
    expect(readFixture('UHC Uster - UHC Pfannenstiel Egg', 'UHC Pfannenstiel Egg')).toEqual({ opponent: 'UHC Uster', home: false })
    expect(readFixture('Pfannenstiel Egg vs. Glattal Falcons', 'UHC Pfannenstiel Egg')).toEqual({ opponent: 'Glattal Falcons', home: true })
    expect(readFixture('Cupspiel', 'UHC Pfannenstiel Egg')).toEqual({ opponent: 'Cupspiel', home: true })
  })

  it('ordnet einen Ortstext nur einer eindeutig passenden Halle zu', () => {
    const venues = [venue('a', 'Sporthalle Buchholz', 'Uster'), venue('b', 'Sporthalle Hardau', 'Zürich')]
    expect(findVenue('Sporthalle Buchholz, Hallenstrasse 1, 8610 Uster', venues)?.id).toBe('a')
    expect(findVenue('Hardau Sporthalle Zürich', venues)?.id).toBe('b')
    expect(findVenue('Turnhalle Breiti, Mönchaltorf', venues)).toBeNull()
    expect(findVenue('', venues)).toBeNull()
  })
})

describe('Kalender-Abo von swiss unihockey', () => {
  const text = [
    'BEGIN:VCALENDAR',
    'X-WR-CALNAME:swiss unihockey - Tigers Langnau L-UPL Men',
    'BEGIN:VEVENT',
    'DTSTART:20270227T160000Z',
    'GEO:46.922333;7.628614',
    'LOCATION:Unihoc Arena\\, Biglen',
    'SUMMARY:Tigers Langnau - HC Rychenberg Winterthur',
    'UID:game110200',
    'X-ALT-DESC:FMTTYPE=text/html:<html><body><a href="https://myapp.swissuniho',
    ' ckey.ch/game-view/110200">Link to game</a></body></html>',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  it('liest Koordinaten und Spielnummer', () => {
    const [event] = parseCalendar(text)
    expect(event.geo).toEqual({ lat: 46.922333, lng: 7.628614 })
    expect(event.uid).toBe('game110200')
    expect(event.location).toBe('Unihoc Arena, Biglen')
  })

  it('ordnet über die Koordinaten zu, auch wenn der Name abweicht', () => {
    const near = { ...venue('x', 'Sporthalle Hardau', 'Zürich'), lat: 47.3826, lng: 8.5091 }
    expect(findVenue('Hardau, Zürich', [near], { lat: 47.382593, lng: 8.509116 })?.id).toBe('x')
    expect(findVenue('Andere Halle, Bern', [near], { lat: 46.95, lng: 7.44 })).toBeNull()
    // 480 m daneben, aber gleicher Name: dieselbe Halle
    const buchholz = { ...venue('b', 'Sporthalle Buchholz', 'Uster'), lat: 47.3555, lng: 8.7225 }
    expect(findVenue('Buchholz, Uster', [buchholz], { lat: 47.3596, lng: 8.725532 })?.id).toBe('b')
    // 1 km daneben mit anderem Namen: eine andere Halle
    const ruebisbach = { ...venue('r', 'Sporthalle Ruebisbach', 'Kloten'), lat: 47.4502, lng: 8.5764 }
    expect(findVenue('Stiftung Sporthalle Stighag, Kloten', [ruebisbach], { lat: 47.456246, lng: 8.584286 })).toBeNull()
  })

  it('liest Hallenname und Ort aus dem Ortstext', () => {
    expect(venueFromLocation('Unihoc Arena, Biglen')).toEqual({ name: 'Unihoc Arena', city: 'Biglen' })
    expect(venueFromLocation('Sporthalle Buchholz, Hallenstrasse 1, 8610 Uster')).toEqual({ name: 'Sporthalle Buchholz', city: 'Uster' })
    expect(venueFromLocation('Dreifachsporthalle Kantonsschule Zug')).toEqual({ name: 'Dreifachsporthalle Kantonsschule Zug', city: 'Zug' })
  })
})
