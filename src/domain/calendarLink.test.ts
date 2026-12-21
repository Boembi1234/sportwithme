import { describe, expect, it } from 'vitest'
import { calendarFetchPath, normalizeCalendarLink } from './calendarLink'

const LINK = 'webcal://swissunihockey-api.azurewebsites.net/api/ExternalCalendarAPI/GetTeamCalendar/2187/abc.ics'

describe('Kalender-Link', () => {
  it('macht aus webcal eine https-Adresse', () => {
    expect(normalizeCalendarLink(` ${LINK} `)).toBe('https://swissunihockey-api.azurewebsites.net/api/ExternalCalendarAPI/GetTeamCalendar/2187/abc.ics')
  })

  it('leitet bekannte Anbieter über die eigene Seite', () => {
    expect(calendarFetchPath(LINK)).toEqual({ provider: 'swiss unihockey', path: '/kalender/swissunihockey/GetTeamCalendar/2187/abc.ics' })
  })

  it('kennt den Link aus der neuen Unihockey-App', () => {
    expect(calendarFetchPath('webcal://api-hub.swissunihockey.ch/api/ExternalCalendarAPI/GetTeamCalendar/2076/abc.ics')).toEqual({
      provider: 'swiss unihockey',
      path: '/kalender/swissunihockey-hub/GetTeamCalendar/2076/abc.ics',
    })
  })

  it('lehnt andere Adressen ab, auch auf demselben Server', () => {
    expect(calendarFetchPath('https://example.com/kalender.ics')).toBeNull()
    expect(calendarFetchPath('https://swissunihockey-api.azurewebsites.net/api/Other/x')).toBeNull()
  })

  it('leitet den Kalender des FVRZ samt Abfrage weiter', () => {
    const link = 'https://matchcenter.fvrz.ch/portaldata/1/nisrd/WebService/verein/calendar.asmx/Team?v=1473&t=58968&sp=de&format=ics'
    expect(calendarFetchPath(link)).toEqual({ provider: 'FVRZ', path: '/kalender/fvrz/Team?v=1473&t=58968&sp=de&format=ics' })
    expect(calendarFetchPath('https://matchcenter.fvrz.ch/portaldata/1/nisrd/WebService/verein/other.asmx/Team?v=1')).toBeNull()
  })

  it('leitet Eishockey und Volleyball weiter', () => {
    const sihf = 'webcal://www.sihf.ch/umbraco/GameCenter/Team/ExportSchedule?teamId=103412&leagueId=116&regionId=1&format=Ics&languageCode=de-CH'
    expect(calendarFetchPath(sihf)).toEqual({
      provider: 'Swiss Ice Hockey',
      path: '/kalender/sihf/ExportSchedule?teamId=103412&leagueId=116&regionId=1&format=Ics&languageCode=de-CH',
    })
    const volley = 'https://volleymanager.volleyball.ch/iCal/schedule/306b7ac83ee63ecc3c30931d6b81a21005da28eb'
    expect(calendarFetchPath(volley)).toEqual({ provider: 'Swiss Volley', path: '/kalender/volleyball/306b7ac83ee63ecc3c30931d6b81a21005da28eb' })
    expect(calendarFetchPath('https://volleymanager.volleyball.ch/other/x')).toBeNull()
  })

  it('kennt den iCal-Link von basketplan und lässt die Saison weg', () => {
    expect(calendarFetchPath('https://www.basketplan.ch/exportTeamGamesICAL.do?teamId=5685&seasonId=31')).toEqual({
      provider: 'Swiss Basketball',
      path: '/kalender/basketplan?teamId=5685',
    })
    expect(calendarFetchPath('http://basketplan.ch/exportTeamGamesICAL.do?teamId=5685')?.path).toBe('/kalender/basketplan?teamId=5685')
    // Andere Seiten von basketplan gehen nicht durch
    expect(calendarFetchPath('https://www.basketplan.ch/findTeamById.do?teamId=5685')).toBeNull()
  })
})
