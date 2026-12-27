import { describe, expect, it } from 'vitest'
import { hasContent, recentPlaces, sportChoices, sportName, sportYear } from './activities'
import { bySeason, playedGames } from './player'
import type { Activity } from './types'
import { buildWorld, type RawData } from './world'

const activity = (id: string, over: Partial<Activity> = {}): Activity => ({
  id,
  userId: 'me',
  sport: 'Laufen',
  kind: 'training',
  day: '2026-12-10',
  at: '2026-12-10T18:00:00.000Z',
  note: 'Runde um den See',
  withIds: [],
  applause: [],
  comments: [],
  ...over,
})

const world = (activities?: Activity[]) =>
  buildWorld({
    venues: [], leagues: [], teams: [], matches: [], attendances: [], matchPlayers: [], comments: [], cheers: [], resultFlags: [], blocks: [], roster: [], spotFollows: [],
    potmVotes: [], friendRequests: { incoming: [], outgoing: [] }, checkIns: [], reports: [], applause: [], invitations: [], meetups: [], teamInvites: [],
    users: [
      { id: 'me', name: 'Robin Keller', initials: 'RK', teamIds: [], isMe: true },
      { id: 'tim', name: 'Tim Widmer', initials: 'TW', teamIds: [] },
    ],
    activities,
  } satisfies RawData)

describe('Training oder Wettkampf', () => {
  it('erscheint im Feed, Wettkämpfe vor Trainings desselben Tages', () => {
    const w = world([
      activity('a', { at: '2026-12-10T20:00:00.000Z' }),
      activity('b', { userId: 'tim', kind: 'competition', sport: 'Schwingen', result: '3. Rang', at: '2026-12-10T12:00:00.000Z' }),
      activity('c', { at: '2026-12-11T12:00:00.000Z' }),
    ])
    expect(w.feed.map((f) => f.kind === 'activity' && f.activity.id)).toEqual(['c', 'b', 'a'])
  })

  it('zählt nicht als Spiel, für Punkte und Rangliste', () => {
    const w = world([activity('a', { kind: 'competition', result: '1. Rang' })])
    expect(bySeason(playedGames(w, 'me'))).toEqual([])
    expect(w.ranking.every((r) => r.points === 0)).toBe(true)
  })

  it('zeigt nur bekannte Personen und meinen Applaus', () => {
    const [a] = world([activity('a', { withIds: ['tim', 'fremd'], applause: ['me', 'fremd'], comments: [{ id: 'k', userId: 'fremd', body: 'x', at: '2026-12-10T19:00:00.000Z' }] })]).activities
    expect(a.companions.map((u) => u.id)).toEqual(['tim'])
    expect([a.applause, a.applaudedByMe, a.applauders.map((u) => u.id)]).toEqual([2, true, ['me']])
    expect(a.comments).toEqual([])
  })

  it('läuft mit einem Zwischenspeicher ohne Einträge', () => {
    expect(world(undefined).activities).toEqual([])
  })

  it('behält den Kalendertag', () => {
    expect(world([activity('a')]).activities[0].day.getDate()).toBe(10)
  })

  it('zählt pro Sportart im Kalenderjahr', () => {
    const w = world([activity('a'), activity('b', { sport: 'laufen', kind: 'competition' }), activity('c', { sport: 'Velo' }), activity('d', { day: '2025-12-31' }), activity('e', { userId: 'tim' })])
    expect(sportYear(w, 'me', 2026)).toEqual([
      { sport: 'Laufen', trainings: 1, competitions: 1 },
      { sport: 'Velo', trainings: 1, competitions: 0 },
    ])
  })

  it('schlägt meine Sportarten zuerst vor und lässt jede andere zu', () => {
    const w = world([activity('a', { sport: 'Hornussen' })])
    const all = sportChoices(w, '')
    expect(all.mine).toEqual(['Hornussen'])
    expect(all.free).toBeNull()
    expect(sportChoices(w, 'tisch-tennis')).toEqual({ mine: [], others: ['Tischtennis'], free: null })
    expect(sportChoices(w, ' unterwasser rugby ').free).toBe('Unterwasser rugby')
    expect(sportChoices(w, '相撲').free).toBe('相撲')
    expect(sportChoices(w, 'hornussen').free).toBeNull()
  })

  it('schreibt bekannte Sportarten einheitlich', () => {
    expect(sportName('schwingen')).toBe('Schwingen')
    expect(sportName('  bogen   schiessen ')).toBe('Bogen schiessen')
  })

  it('merkt sich Orte pro Sportart', () => {
    const w = world([activity('a', { place: 'Uetliberg' }), activity('b', { place: 'Uetliberg' }), activity('c', { sport: 'Velo', place: 'Albis' })])
    expect(recentPlaces(w, 'Laufen')).toEqual(['Uetliberg'])
  })

  it('verlangt Foto, Satz oder Resultat', () => {
    expect(hasContent({ note: '  ' })).toBe(false)
    expect(hasContent({ result: '3. Rang' })).toBe(true)
  })
})
