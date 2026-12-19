import { describe, expect, it } from 'vitest'
import { calendarOwner, type CalendarGame, type KnownGame } from './calendarOwner'

const day = (n: number) => new Date(Date.UTC(2027, 0, n, 18))

/** Spielplan von «egg»: zehn Spiele gegen wechselnde Gegner, abwechselnd daheim */
const games: KnownGame[] = Array.from({ length: 10 }, (_, i) => ({
  externalId: `uid-${i}`,
  start: day(i + 1),
  venueId: i % 2 ? `halle-${i}` : 'kirchwies',
  homeTeamId: i % 2 ? `gegner-${i % 5}` : 'egg',
  awayTeamId: i % 2 ? 'egg' : `gegner-${i % 5}`,
}))
const calendar: CalendarGame[] = games.map((g) => ({ uid: g.externalId, start: g.start, venueId: g.venueId }))

describe('Wem ein Kalender gehört', () => {
  it('erkennt das Team an denselben Terminen', () => {
    expect(calendarOwner(calendar, games)).toEqual({ teamId: 'egg', shared: 10, by: 'games' })
  })

  it('erkennt es ohne Kennung an Zeit und Halle', () => {
    const plain = calendar.map((e) => ({ start: e.start, venueId: e.venueId }))
    expect(calendarOwner(plain, games)?.teamId).toBe('egg')
  })

  it('erkennt es am selben Kalender-Link, auch ohne erfasste Spiele', () => {
    const teams = [{ id: 'egg', calendarUrl: 'https://verband.example/egg.ics' }]
    expect(calendarOwner(calendar, [], teams, 'https://verband.example/egg.ics')).toEqual({ teamId: 'egg', shared: 10, by: 'link' })
  })

  it('hält einen Gegner nicht für das eigene Team', () => {
    // Kalender eines Gegners: zwei Spiele gegen Egg, der Rest ist unbekannt
    const rival: CalendarGame[] = [
      { uid: 'uid-1', start: day(2), venueId: 'halle-1' },
      { uid: 'uid-6', start: day(7), venueId: 'kirchwies' },
      ...Array.from({ length: 8 }, (_, i) => ({ uid: `fremd-${i}`, start: day(20 + i), venueId: 'anderswo' })),
    ]
    expect(calendarOwner(rival, games)).toBeNull()
  })

  it('legt sich bei zwei gemeinsamen Spielen nicht fest', () => {
    const two = calendar.slice(0, 2)
    expect(calendarOwner(two, games)).toBeNull()
  })

  it('findet nichts in einem neuen Kalender', () => {
    expect(calendarOwner([{ uid: 'neu', start: day(30), venueId: 'x' }], games)).toBeNull()
  })
})
