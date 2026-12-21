import { describe, expect, it } from 'vitest'
import { parseCalendar } from './ics'
import { calendarName, homeLocation, readCalendarTeam } from './calendarTeam'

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

  it('nimmt bei Eishockey die Liga aus der Klammer im Titel', () => {
    const text = [
      'BEGIN:VCALENDAR',
      ...['ZSC Lions', 'SC Bern Future'].flatMap((other, i) => [
        'BEGIN:VEVENT',
        `UID:sihf-game-${i}`,
        `DTSTART;TZID="W. Europe Standard Time":2026080${i + 1}T080000`,
        `SUMMARY:EHC Kloten - ${other} (U18-Elit)`,
        'LOCATION:SWISS Arena\\, Trainingshalle\\, 8302 Kloten',
        'END:VEVENT',
      ]),
      'END:VCALENDAR',
    ].join('\n')
    const events = parseCalendar(text)
    expect(events[0].summary).toBe('EHC Kloten - ZSC Lions')
    expect(readCalendarTeam(text, events)).toEqual({ teamName: 'EHC Kloten', club: 'EHC Kloten', label: undefined, league: 'U18-Elit' })
  })

  it('liest Handball-Titel mit Liga-Code vorne', () => {
    const text = [
      'BEGIN:VCALENDAR',
      ...['HSC Suhr Aarau', 'Kadetten Schaffhausen'].flatMap((other, i) => [
        'BEGIN:VEVENT',
        `DTSTART:2026083${i}T170000`,
        `SUMMARY:QHL-01 - Pfadi Winterthur - ${other}`,
        'LOCATION:Winterthur AXA Arena',
        'END:VEVENT',
      ]),
      'END:VCALENDAR',
    ].join('\n')
    const events = parseCalendar(text)
    expect(events[0].summary).toBe('Pfadi Winterthur - HSC Suhr Aarau')
    expect(readCalendarTeam(text, events)).toEqual({ teamName: 'Pfadi Winterthur', club: 'Pfadi Winterthur', label: undefined, league: 'QHL' })
  })

  describe('Heimhalle', () => {
    const at = (day: string, h: number) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`)
    // Runden: zwei Spiele pro Tag in derselben Halle, wechselnde Gastgeber
    const rounds = [
      { location: 'Kantihalle, Frauenfeld', home: false, start: at('2026-12-20', 9) },
      { location: 'Kantihalle, Frauenfeld', home: true, start: at('2026-12-20', 11) },
      { location: 'MZH Schwarz, Rüti ZH', home: true, start: at('2027-01-10', 13) },
      { location: 'MZH Schwarz, Rüti ZH', home: false, start: at('2027-01-10', 15) },
      { location: 'Sporthalle Heuel, Rümlang', home: false, start: at('2027-02-14', 12) },
      { location: 'Sporthalle Heuel, Rümlang', home: true, start: at('2027-02-14', 14) },
      { location: 'Kantihalle, Frauenfeld', home: true, start: at('2027-03-07', 9) },
      { location: 'Kantihalle, Frauenfeld', home: false, start: at('2027-03-07', 11) },
    ]

    it('nimmt bei Runden die Halle im Ort des Vereins', () => {
      expect(homeLocation(rounds, 'Chilis Rümlang-Regensdorf')).toBe('Sporthalle Heuel, Rümlang')
    })

    it('lässt die Heimhalle offen, wenn nur Runden zählen', () => {
      expect(homeLocation(rounds, 'Chilis Glattal')).toBeNull()
    })

    it('nimmt sonst die Halle mit den meisten Heimspielen', () => {
      const league = [
        { location: 'Halle A, Uster', home: true, start: at('2026-10-01', 19) },
        { location: 'Halle A, Uster', home: true, start: at('2026-10-15', 19) },
        { location: 'Halle B, Wetzikon', home: false, start: at('2026-10-08', 19) },
      ]
      expect(homeLocation(league, 'Tigers Glattal')).toBe('Halle A, Uster')
    })
  })
})

describe('Basketball (basketplan)', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'DTSTART:20261213T160000',
    "SUMMARY:Basketplan:26-10768 ProBasket: MixU14M  'Goldcoast Wallabies MU14",
    " ' <-> 'Frauenfeld MU14Tu'",
    "LOCATION:'Kantonsschule Frauenfeld 1' (B) Sternwartestrasse 5 / 8500 Frau",
    ' enfeld',
    'UID:20261221T142134Z-1@basketplan-prd',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'DTSTART:20261213T171500',
    "SUMMARY:Basketplan:26-10771 ProBasket: MixU14M  'BIQ MU14' <-> 'Frauenfel",
    " d MU14Tu'",
    "LOCATION:'Kantonsschule Frauenfeld 1' (B) Sternwartestrasse 5 / 8500 Frau",
    ' enfeld',
    'UID:20261221T142135Z-1@basketplan-prd',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  it('liest Spiel, Halle, Liga und eine feste Kennung', () => {
    const [first] = parseCalendar(ics)
    expect(first.summary).toBe('Goldcoast Wallabies MU14 - Frauenfeld MU14Tu')
    expect(first.location).toBe('Kantonsschule Frauenfeld, Sternwartestrasse 5, 8500 Frauenfeld')
    // basketplan vergibt die UID bei jedem Abruf neu; die Spielnummer nicht
    expect(first.uid).toBe('basketplan-26-10768')
    expect(first.tag).toBe('MixU14M')
  })

  it('erkennt das eigene Team', () => {
    const events = parseCalendar(ics)
    expect(readCalendarTeam(ics, events)).toMatchObject({ teamName: 'Frauenfeld MU14Tu', league: 'MixU14M' })
  })
})

describe('Basketball mit Liga aus mehreren Wörtern', () => {
  const event = (n: string, start: string, summary: string) =>
    ['BEGIN:VEVENT', `DTSTART:${start}`, `SUMMARY:Basketplan:${n} SWB: ${summary}`, "LOCATION:'Site sportif St-Léonard 2' (-) Allée du Cimetière / 1700 Fribourg", 'END:VEVENT']
  const ics = [
    'BEGIN:VCALENDAR',
    ...event('26-02430', '20260913T140000', "CSJC U18 Men National 'Académie Fribourg' <-> 'GC Zürich'"),
    ...event('26-06481', '20261004T140000', "U18M Championnat national 'Académie Fribourg' <-> 'Bernex Basket CPE'"),
    ...event('26-06488', '20261011T140000', "U18M Championnat national 'GC Zürich' <-> 'Académie Fribourg'"),
    'END:VCALENDAR',
  ].join('\r\n')

  it('trennt Liga und Teams und nimmt die häufigste Liga', () => {
    const events = parseCalendar(ics)
    expect(events[0].summary).toBe('Académie Fribourg - GC Zürich')
    expect(events[0].tag).toBe('CSJC U18 Men National')
    expect(readCalendarTeam(ics, events)).toMatchObject({ teamName: 'Académie Fribourg', league: 'U18M Championnat national' })
  })
})
