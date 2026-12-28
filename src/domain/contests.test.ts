import { describe, expect, it } from 'vitest'
import { alsoThere, recentEvents, sportChoices, sportName, sportYear } from './contests'
import { bySeason, playedGames } from './player'
import type { Contest } from './types'
import { buildWorld, type RawData } from './world'

const contest = (id: string, over: Partial<Contest> = {}): Contest => ({
  id,
  userId: 'me',
  sport: 'Schwingen',
  event: 'Hallenschwinget Brunegg',
  result: '3. Rang',
  day: '2026-12-10',
  at: '2026-12-10T18:00:00.000Z',
  withIds: [],
  applause: [],
  comments: [],
  ...over,
})

const world = (contests?: Contest[]) =>
  buildWorld({
    venues: [], leagues: [], teams: [], matches: [], attendances: [], matchPlayers: [], comments: [], cheers: [], resultFlags: [], blocks: [], roster: [], spotFollows: [],
    potmVotes: [], friendRequests: { incoming: [], outgoing: [] }, checkIns: [], reports: [], applause: [], invitations: [], meetups: [], teamInvites: [],
    users: [
      { id: 'me', name: 'Robin Keller', initials: 'RK', teamIds: [], isMe: true },
      { id: 'tim', name: 'Tim Widmer', initials: 'TW', teamIds: [] },
    ],
    contests,
  } satisfies RawData)

describe('Wettkampf posten', () => {
  it('erscheint im Feed, neuste Tage zuerst', () => {
    const w = world([contest('a'), contest('b', { userId: 'tim', at: '2026-12-11T12:00:00.000Z' })])
    expect(w.feed.map((f) => f.kind === 'contest' && f.contest.id)).toEqual(['b', 'a'])
  })

  it('zählt nicht als Spiel, für Punkte und Rangliste', () => {
    const w = world([contest('a', { result: '1. Rang' })])
    expect(bySeason(playedGames(w, 'me'))).toEqual([])
    expect(w.ranking.every((r) => r.points === 0)).toBe(true)
  })

  it('zeigt nur bekannte Personen und meinen Applaus', () => {
    const [a] = world([contest('a', { withIds: ['tim', 'fremd'], applause: ['me', 'fremd'], comments: [{ id: 'k', userId: 'fremd', body: 'x', at: '2026-12-10T19:00:00.000Z' }] })]).contests
    expect(a.companions.map((u) => u.id)).toEqual(['tim'])
    expect([a.applause, a.applaudedByMe, a.applauders.map((u) => u.id)]).toEqual([2, true, ['me']])
    expect(a.comments).toEqual([])
  })

  it('läuft mit einem Zwischenspeicher ohne Wettkämpfe', () => {
    expect(world(undefined).contests).toEqual([])
  })

  it('behält den Kalendertag', () => {
    expect(world([contest('a')]).contests[0].day.getDate()).toBe(10)
  })

  it('zählt pro Sportart im Kalenderjahr', () => {
    const w = world([contest('a'), contest('b', { sport: 'schwingen' }), contest('c', { sport: 'Faustball' }), contest('d', { day: '2025-12-31' }), contest('e', { userId: 'tim' })])
    expect(sportYear(w, 'me', 2026)).toEqual([
      { sport: 'Schwingen', count: 2 },
      { sport: 'Faustball', count: 1 },
    ])
  })

  it('findet, wer am selben Wettkampf war', () => {
    const w = world([contest('a'), contest('b', { userId: 'tim', event: 'hallenschwinget  brunegg' }), contest('c', { userId: 'tim', day: '2026-12-03' }), contest('d', { userId: 'tim', event: 'Anderer Anlass' })])
    const mine = w.contests.find((c) => c.id === 'a')!
    expect(alsoThere(w, mine).map((c) => c.id)).toEqual(['b'])
  })

  it('schlägt Wettkämpfe von Freunden vor, bis ich selbst gepostet habe', () => {
    const today = new Date('2026-12-12T12:00:00')
    const tim = [contest('a', { userId: 'tim' }), contest('b', { userId: 'tim', event: 'Alt', day: '2026-10-01' }), contest('c', { userId: 'tim', event: 'Meeting', sport: 'Leichtathletik' })]
    expect(recentEvents(world(tim), 'Schwingen', today).map((c) => c.event)).toEqual(['Hallenschwinget Brunegg'])
    expect(recentEvents(world([...tim, contest('d')]), 'Schwingen', today)).toEqual([])
  })

  it('schlägt meine Sportarten zuerst vor und lässt jede andere zu', () => {
    const w = world([contest('a', { sport: 'Seilziehen' })])
    expect(sportChoices(w, '').mine).toEqual(['Seilziehen'])
    expect(sportChoices(w, '').free).toBeNull()
    expect(sportChoices(w, 'tisch-tennis')).toEqual({ mine: [], others: ['Tischtennis'], free: null })
    expect(sportChoices(w, ' unterwasser rugby ').free).toBe('Unterwasser rugby')
    expect(sportChoices(w, '相撲').free).toBe('相撲')
    expect(sportChoices(w, 'seilziehen').free).toBeNull()
  })

  it('schlägt keinen Freizeitsport vor', () => {
    const { others } = sportChoices(world(), '')
    for (const name of ['Laufen', 'Velo', 'Wandern', 'Fitness', 'Yoga']) expect(others).not.toContain(name)
  })

  it('schreibt bekannte Sportarten einheitlich', () => {
    expect(sportName('schwingen')).toBe('Schwingen')
    expect(sportName('unihockey')).toBe('Unihockey')
    expect(sportName('  bogen   schiessen ')).toBe('Bogen schiessen')
  })
})
