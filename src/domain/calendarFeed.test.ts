import { describe, expect, it } from 'vitest'
import { feedCalendar, feedEvents, feedToken, type FeedRow } from './calendarFeed'

const row: FeedRow = {
  match_id: 'm1',
  start_at: '2027-01-10T14:00:00Z',
  home: 'Zürich Lions',
  away: 'UHC Uster',
  venue: 'Hardau',
  city: 'Zürich',
  approx: false,
  sport: 'unihockey',
  league: '2. Liga',
  role: 'watch',
}

describe('feedToken', () => {
  it('liest nur gültige UUIDs', () => {
    expect(feedToken('/kalender/abo/0A1B2C3D-0000-4000-8000-000000000000.ics')).toBe('0a1b2c3d-0000-4000-8000-000000000000')
    expect(feedToken('/kalender/abo/0a1b2c3d-0000-4000-8000-000000000000')).not.toBeNull()
    expect(feedToken('/kalender/abo/abc')).toBeNull()
    expect(feedToken('/kalender/abo/0a1b2c3d-0000-4000-8000-000000000000/x')).toBeNull()
  })
})

describe('feedEvents', () => {
  it('beschriftet Spielen und Zuschauen', () => {
    const [watch, play] = feedEvents([row, { ...row, match_id: 'm2', role: 'play', venue: 'Ort offen' }], 'https://x.ch')
    expect(watch.title).toBe('Ich schaue zu: Zürich Lions gegen UHC Uster')
    expect(watch.location).toBe('Hardau, Zürich')
    expect(watch.url).toBe('https://x.ch/spiel/m1')
    expect(watch.end.getTime() - watch.start.getTime()).toBe(7_200_000)
    expect(play.title.startsWith('Ich spiele:')).toBe(true)
    expect(play.location).toBeUndefined()
  })

  it('setzt Aktualisierungs-Hinweise im Abo', () => {
    const ics = feedCalendar([row], 'https://x.ch', new Date('2026-12-21T00:00:00Z'))
    expect(ics).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT1H')
    expect(ics).toContain('UID:m1@sportwithme')
  })
})
