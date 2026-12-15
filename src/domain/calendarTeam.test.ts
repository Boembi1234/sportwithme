import { describe, expect, it } from 'vitest'
import { calendarName, readCalendarTeam } from './calendarTeam'

const cal = (name: string) => `BEGIN:VCALENDAR\r\nX-WR-CALNAME:${name}\r\nEND:VCALENDAR`

describe('Team aus dem Kalender-Abo', () => {
  it('liest Team und Liga aus dem Kalender von swiss unihockey', () => {
    const text = cal('swiss unihockey - Tigers Langnau L-UPL Men')
    expect(calendarName(text)).toBe('swiss unihockey - Tigers Langnau L-UPL Men')
    expect(
      readCalendarTeam(text, ['Tigers Langnau - HC Rychenberg Winterthur', 'WASA St. Gallen - Tigers Langnau', 'Tigers Langnau - UHC Uster']),
    ).toEqual({ teamName: 'Tigers Langnau', club: 'Tigers Langnau', label: undefined, league: 'L-UPL Männer' })
  })

  it('trennt den Teamzusatz vom Verein', () => {
    const text = cal('swiss unihockey - UHC Uster II 2. Liga Men')
    expect(readCalendarTeam(text, ['UHC Uster II - Glattal Falcons', 'Bülach Floorball - UHC Uster II'])).toEqual({
      teamName: 'UHC Uster II',
      club: 'UHC Uster',
      label: 'II',
      league: '2. Liga Männer',
    })
  })

  it('entscheidet bei nur einem Spiel über den Kalendernamen', () => {
    const text = cal('swiss unihockey - Zug United L-UPL Women')
    expect(readCalendarTeam(text, ['Kloten-Dietlikon Jets - Zug United'])?.teamName).toBe('Zug United')
    expect(readCalendarTeam(text, ['Kloten-Dietlikon Jets - Zug United'])?.league).toBe('L-UPL Frauen')
  })

  it('gibt ohne Spiele nichts zurück', () => {
    expect(readCalendarTeam(cal('swiss unihockey - X'), [])).toBeNull()
  })
})
