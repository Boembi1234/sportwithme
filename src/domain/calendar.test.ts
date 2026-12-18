import { describe, expect, it } from 'vitest'
import { calendarRole, monthGrid, shiftMonth } from './calendar'
import { escapeIcs, foldLine, icsTime, toIcs } from './icsExport'

const role = (p: Partial<{ ownMatch: boolean; iPlay: boolean; iGo: boolean; iCheckedIn: boolean }>) =>
  calendarRole({ ownMatch: false, iPlay: false, iGo: false, iCheckedIn: false, ...p })

describe('calendarRole', () => {
  it('trennt Spielen und Zuschauen, Spielen geht vor', () => {
    expect(role({ ownMatch: true })).toBe('play')
    expect(role({ iPlay: true })).toBe('play')
    expect(role({ ownMatch: true, iGo: true })).toBe('play')
    expect(role({ iGo: true })).toBe('watch')
    expect(role({ iCheckedIn: true })).toBe('watch')
    expect(role({})).toBeNull()
  })
})

describe('monthGrid', () => {
  it('beginnt am Montag und füllt ganze Wochen', () => {
    const days = monthGrid(new Date(2026, 11, 1))
    expect(days[0].getDay()).toBe(1)
    expect(days[0].getDate()).toBe(30) // Mo, 30. November
    expect(days.length % 7).toBe(0)
    expect(days.at(-1)!.getDate()).toBe(3) // So, 3. Januar
  })

  it('wechselt über das Jahr', () => {
    expect(shiftMonth(new Date(2026, 11, 19), 1)).toEqual(new Date(2027, 0, 1))
    expect(shiftMonth(new Date(2027, 0, 5), -1)).toEqual(new Date(2026, 11, 1))
  })
})

describe('ICS-Export', () => {
  it('maskiert Sonderzeichen', () => {
    expect(escapeIcs('Halle Buchholz, Uster; 2. OG\nEingang Süd')).toBe('Halle Buchholz\\, Uster\\; 2. OG\\nEingang Süd')
  })

  it('schreibt UTC ohne Trennzeichen', () => {
    expect(icsTime(new Date('2026-12-19T18:30:00Z'))).toBe('20261219T183000Z')
  })

  it('faltet lange Zeilen nach 75 Bytes', () => {
    const folded = foldLine(`SUMMARY:${'ü'.repeat(60)}`)
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75)
    expect(folded.replace(/\r\n /g, '')).toBe(`SUMMARY:${'ü'.repeat(60)}`)
  })

  it('baut einen Termin pro Spiel', () => {
    const text = toIcs(
      [{ uid: 'm1@sportwithme', start: new Date('2026-12-19T18:30:00Z'), end: new Date('2026-12-19T20:30:00Z'), title: 'Ich spiele: UHC Uster gegen Zug United', location: 'Buchholz, Uster' }],
      new Date('2026-12-18T10:00:00Z'),
    )
    expect(text).toContain('BEGIN:VEVENT\r\nUID:m1@sportwithme\r\n')
    expect(text).toContain('DTSTART:20261219T183000Z')
    expect(text).toContain('LOCATION:Buchholz\\, Uster')
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
})
