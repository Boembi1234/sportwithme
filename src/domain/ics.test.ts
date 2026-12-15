import { describe, expect, it } from 'vitest'
import { findVenue, parseCalendar, readFixture } from './ics'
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
    expect(events[1].start.getHours()).toBe(18)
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
