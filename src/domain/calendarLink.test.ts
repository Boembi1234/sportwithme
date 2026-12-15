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

  it('lehnt andere Adressen ab, auch auf demselben Server', () => {
    expect(calendarFetchPath('https://example.com/kalender.ics')).toBeNull()
    expect(calendarFetchPath('https://swissunihockey-api.azurewebsites.net/api/Other/x')).toBeNull()
  })
})
