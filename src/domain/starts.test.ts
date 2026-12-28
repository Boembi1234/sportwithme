import { describe, expect, it } from 'vitest'
import { sportVerb, sportYear, upcomingEvents } from './contests'
import { contestToStart, friendStarts, myCheer, myFanblock, openContest, startCheers, startWhen } from './starts'
import type { Contest } from './types'
import { buildWorld, type RawData } from './world'

const at = new Date('2026-12-19T10:00:00')
const plan = (id: string, over: Partial<Contest> = {}): Contest => ({
  id, userId: 'luca', sport: 'Schwingen', event: 'Hallenschwinget', day: '2026-12-19', at: '2026-12-18T18:00:00.000Z', withIds: [], applause: [], comments: [], ...over,
})
const world = (contests: Contest[], over: Partial<RawData> = {}) =>
  buildWorld({
    venues: [], leagues: [], teams: [], matches: [], attendances: [], matchPlayers: [], comments: [], cheers: [], resultFlags: [], blocks: [], roster: [], spotFollows: [],
    potmVotes: [], friendRequests: { incoming: [], outgoing: [] }, checkIns: [], reports: [], applause: [], invitations: [], meetups: [], teamInvites: [],
    users: [
      { id: 'me', name: 'Robin Keller', initials: 'RK', teamIds: [], isMe: true },
      { id: 'luca', name: 'Luca Frei', initials: 'LF', teamIds: [] },
      { id: 'tim', name: 'Tim Widmer', initials: 'TW', teamIds: [] },
    ],
    contests, ...over,
  } satisfies RawData)

describe('Ankündigen und anfeuern', () => {
  it('eine Ankündigung ist kein Beitrag und zählt nicht in der Statistik', () => {
    const w = world([plan('a'), plan('b', { result: '3. Rang', day: '2026-12-01' })])
    expect(w.contests.map((c) => c.id)).toEqual(['b'])
    expect(w.feed).toHaveLength(1)
    expect(w.announced.map((c) => c.id)).toEqual(['a'])
    expect(sportYear(w, 'luca', 2026)).toEqual([{ sport: 'Schwingen', count: 1 }])
  })

  it('zeigt heutige bis Mitternacht, vergangene nicht, nächste zuerst', () => {
    const w = world([plan('spät', { day: '2027-02-01' }), plan('früh', { start: '08:00' }), plan('gestern', { day: '2026-12-18' }), plan('ich', { userId: 'me' })])
    expect(friendStarts(w, at).map((s) => s.contest!.id)).toEqual(['früh', 'spät'])
    expect(friendStarts(w, at, (u) => u.id === 'tim')).toEqual([])
  })

  it('sagt, wer was wann macht', () => {
    const [luca] = world([plan('a', { start: '13:00' })]).announced
    const start = contestToStart(luca)
    expect([start.title, startWhen(start, at)]).toEqual(['Luca schwingt', 'Heute, 13:00'])
    expect(startWhen(contestToStart({ ...luca, start: undefined }), at)).toBe('Heute')
    expect(contestToStart(luca, true).title).toBe('Du schwingst')
    expect([sportVerb('Faustball'), sportVerb('Judo'), sportVerb('Tischtennis', true), sportVerb('Schwimmen')]).toEqual(['spielt', 'startet', 'spielst', 'schwimmt'])
  })

  it('kennt mein Anfeuern und zählt Unbekannte mit', () => {
    const start = contestToStart(world([plan('a', { cheers: [{ id: '1', userId: 'me', body: 'Hopp' }, { id: '2', userId: 'fremd' }] })]).announced[0])
    expect(startCheers(start)).toHaveLength(2)
    expect(myCheer(start, 'me')?.body).toBe('Hopp')
    expect(myCheer(start, 'tim')).toBeNull()
  })

  it('zeigt meinen Fanblock nur mit Leuten drin und nur für die nächsten Tage', () => {
    const cheers = [{ id: '1', userId: 'tim' }]
    expect(myFanblock(world([plan('a', { userId: 'me' })]), at)).toBeNull()
    expect(myFanblock(world([plan('a', { userId: 'me', cheers })]), at)?.start.contest?.id).toBe('a')
    expect(myFanblock(world([plan('a', { userId: 'me', cheers, day: '2026-12-22' })]), at)?.cheers).toHaveLength(1)
    expect(myFanblock(world([plan('a', { userId: 'me', cheers, day: '2026-12-23' })]), at)).toBeNull()
  })

  it('fragt nach dem Wettkampf nach dem Resultat, zwei Wochen lang', () => {
    const mine = (over: Partial<Contest>) => openContest(world([plan('a', { userId: 'me', ...over })]), at)?.id
    expect(mine({ start: '08:00' })).toBeUndefined()
    expect(mine({ start: '05:30' })).toBe('a')
    expect(mine({})).toBeUndefined()
    expect(mine({ day: '2026-12-18' })).toBe('a')
    expect(mine({ day: '2026-12-01' })).toBeUndefined()
    expect(mine({ day: '2026-12-18', result: '1. Rang' })).toBeUndefined()
  })

  it('schlägt angekündigte Wettkämpfe von Freunden vor', () => {
    expect(upcomingEvents(world([plan('a'), plan('b', { userId: 'tim' })]), 'schwingen', at).map((c) => c.id)).toEqual(['a'])
    expect(upcomingEvents(world([plan('a'), plan('b', { userId: 'me' })]), 'schwingen', at)).toEqual([])
  })
})
