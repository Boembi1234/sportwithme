import { describe, expect, it } from 'vitest'
import { teamResultLine, teamResults } from './teamResults'
import { buildWorld, type RawData } from './world'

const AT = new Date('2026-12-22T09:00:00.000Z')
const game = (id: string, start: string, homeTeamId: string, awayTeamId: string) => ({ id, leagueId: 'l1', homeTeamId, awayTeamId, venueId: 'v1', start })

function world(overrides: Partial<RawData> = {}) {
  return buildWorld({
    venues: [{ id: 'v1', name: 'Halle', city: 'Egg', canton: 'ZH', kind: 'halle', lat: 47.3, lng: 8.7 }],
    leagues: [{ id: 'l1', sport: 'unihockey', name: '2. Liga' }],
    teams: ['mein', 'tims', 'x', 'y'].map((id) => ({ id, name: id, leagueId: 'l1', venueId: null })),
    users: [
      { id: 'me', name: 'Robin Keller', initials: 'RK', teamIds: ['mein'], isMe: true },
      { id: 'tim', name: 'Tim Widmer', initials: 'TW', teamIds: ['tims'] },
      { id: 'nina', name: 'Nina Schmid', initials: 'NS', teamIds: ['mein'] },
    ],
    matches: [
      game('weit', '2027-02-20T18:00:00.000Z', 'tims', 'x'),
      game('vorbei', '2026-12-20T18:00:00.000Z', 'tims', 'x'),
      game('fremd', '2026-12-23T18:00:00.000Z', 'x', 'y'),
      game('bald', '2027-01-05T18:00:00.000Z', 'y', 'mein'),
    ],
    attendances: [], matchPlayers: [], comments: [], cheers: [], resultFlags: [], blocks: [], roster: [], spotFollows: [], potmVotes: [],
    friendRequests: { incoming: [], outgoing: [] }, checkIns: [], reports: [], applause: [], invitations: [], meetups: [], teamInvites: [],
    ...overrides,
  })
}

const played = (home: number, away: number, over = {}) => ({ ...game('vorbei', '2026-12-20T18:00:00.000Z', 'tims', 'x'), result: { home, away }, ...over })
const report = (userId: string, teamId: string) => ({ userId, matchId: 'vorbei', at: '2026-12-20T20:00:00.000Z', stats: {}, teamId })
const lines = (raw: Partial<RawData>, days?: number) => teamResults(world(raw), AT, undefined, days).map(teamResultLine)

describe('Resultate vom Team', () => {
  it('zeigt das Resultat auch, wenn jemand Unbekanntes es eingetragen hat', () => {
    expect(lines({ matches: [played(6, 4, { resultBy: 'fremd' })] })).toEqual(['Tims Team hat gewonnen'])
    expect(lines({ matches: [played(2, 4)] })).toEqual(['Tims Team hat verloren'])
    expect(lines({ matches: [played(3, 3)] })).toEqual(['Tims Team hat unentschieden gespielt'])
  })

  it('schweigt ohne Resultat, bei alten Spielen und sobald jemand davon gepostet hat', () => {
    expect(lines({ matches: [game('vorbei', '2026-12-20T18:00:00.000Z', 'tims', 'x')] })).toEqual([])
    expect(lines({ matches: [{ ...played(6, 4), start: '2026-11-20T18:00:00.000Z' }] })).toEqual([])
    expect(lines({ matches: [{ ...played(6, 4), start: '2026-11-20T18:00:00.000Z' }] }, 60)).toHaveLength(1)
    expect(lines({ matches: [played(6, 4)], reports: [report('tim', 'tims')] })).toEqual([])
  })

  it('nimmt mein Team, wenn beide bekannt sind, und zählt aus seiner Sicht', () => {
    expect(lines({ matches: [played(6, 4, { awayTeamId: 'mein' })] })).toEqual(['Dein Team hat verloren'])
  })
})
