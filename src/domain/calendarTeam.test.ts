import { describe, expect, it } from 'vitest'
import { parseCalendar } from './ics'
import { calendarName, readCalendarTeam } from './calendarTeam'

const ev = (list: string[]) => list.map((summary) => ({ summary }))
const cal = (name: string) => `BEGIN:VCALENDAR\r\nX-WR-CALNAME:${name}\r\nEND:VCALENDAR`

describe('Team aus dem Kalender-Abo', () => {
  it('liest Team und Liga aus dem Kalender von swiss unihockey', () => {
    const text = cal('swiss unihockey - Tigers Langnau L-UPL Men')
    expect(calendarName(text)).toBe('swiss unihockey - Tigers Langnau L-UPL Men')
    expect(
      readCalendarTeam(text, ev(['Tigers Langnau - HC Rychenberg Winterthur', 'WASA St. Gallen - Tigers Langnau', 'Tigers Langnau - UHC Uster'])),
    ).toEqual({ teamName: 'Tigers Langnau', club: 'Tigers Langnau', label: undefined, league: 'L-UPL Männer' })
  })

  it('trennt den Teamzusatz vom Verein', () => {
    const text = cal('swiss unihockey - UHC Uster II 2. Liga Men')
    expect(readCalendarTeam(text, ev(['UHC Uster II - Glattal Falcons', 'Bülach Floorball - UHC Uster II']))).toEqual({
      teamName: 'UHC Uster II',
      club: 'UHC Uster',
      label: 'II',
      league: '2. Liga Männer',
    })
  })

  it('entscheidet bei nur einem Spiel über den Kalendernamen', () => {
    const text = cal('swiss unihockey - Zug United L-UPL Women')
    expect(readCalendarTeam(text, ev(['Kloten-Dietlikon Jets - Zug United']))?.teamName).toBe('Zug United')
    expect(readCalendarTeam(text, ev(['Kloten-Dietlikon Jets - Zug United']))?.league).toBe('L-UPL Frauen')
  })

  it('gibt ohne Spiele nichts zurück', () => {
    expect(readCalendarTeam(cal('swiss unihockey - X'), [])).toBeNull()
  })

  it('liest einen Volleyball-Kalender (VolleyManager)', () => {
    const text = [
      'BEGIN:VCALENDAR',
      'X-WR-CALNAME:#105 | VBC Cheseaux (LNA\\,  ♀\\, SV)',
      'BEGIN:VEVENT',
      'UID:game-401049',
      'SUMMARY:BIWI VFM - VBC Cheseaux (NLA)',
      'DESCRIPTION:#401049 | BIWI VFM — VBC Cheseaux\\n\\nResul',
      ' tat: -\\n\\nLiga: #7087 | NLA | ♀\\n\\nHalle: Maurice Lacroix Arena 1-3\\nAdresse',
      ' : Chemin des Sports\\, 2350 Saignelégier\\nhttps://maps.google.com/?q=x',
      'LOCATION:Chemin des Sports\\, 2350 Saignelégier',
      'DTSTART;TZID=Europe/Zurich:20270204T200000',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
    const events = parseCalendar(text)
    expect(events[0].summary).toBe('BIWI VFM - VBC Cheseaux')
    expect(events[0].location).toBe('Maurice Lacroix Arena, Saignelégier')
    expect(readCalendarTeam(text, events)).toEqual({ teamName: 'VBC Cheseaux', club: 'VBC Cheseaux', label: undefined, league: 'NLA Frauen' })
  })
})
