import { describe, expect, it } from 'vitest'
import { friendGames } from './friendGames'
import { leaderboard } from './leaderboard'
import { mutualLine, mutualNames } from './people'
import { buildWorld, previewScore, type RawData } from './world'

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

const users = (followed?: boolean) => [
  { id: 'me', name: 'Robin Keller', initials: 'RK', teamIds: ['mein'], isMe: true },
  { id: 'tim', name: 'Tim Widmer', initials: 'TW', teamIds: ['tims'], followed },
]

describe('Folgen', () => {
  it('zeigt die Spiele der Person', () => {
    expect(friendGames(world({ users: users(true) }), AT).map((g) => g.info.match.id)).toEqual(['weit'])
  })

  it('gibt keine Freundespunkte und keinen Platz in der Rangliste', () => {
    const reports = [{ userId: 'tim', matchId: 'vorbei', at: '2026-12-20T20:00:00.000Z', stats: {}, teamId: 'tims' }]
    const [follow, friend] = [world({ users: users(true), reports }), world({ users: users(), reports })]
    const points = (w: typeof follow) => previewScore(w, w.matchById.get('weit')!).total
    expect(points(friend)).toBeGreaterThan(points(follow))
    const names = (w: typeof follow) => leaderboard(w, 'played', AT).map((r) => r.user.id)
    expect(names(friend)).toContain('tim')
    expect(names(follow)).toEqual(['me'])
  })
})

describe('Gemeinsame Freunde', () => {
  it('nennt höchstens drei Namen', () => {
    expect(mutualNames(['Anna'], 1)).toBe('Anna')
    expect(mutualNames(['Anna', 'Ben'], 2)).toBe('Anna und Ben')
    expect(mutualNames(['Anna', 'Ben', 'Carla'], 3)).toBe('Anna, Ben und Carla')
    expect(mutualNames(['Anna', 'Ben', 'Carla', 'Dora'], 10)).toBe('Anna, Ben und 8 weiteren')
    expect(mutualNames(['Anna', 'Ben'], 3)).toBe('Anna, Ben und 1 weiteren Person')
  })

  it('fasst sie in einer Zeile zusammen', () => {
    const [, tim] = users()
    const person = (mutualIds: string[]) => ({ user: tim, isPublic: false, mutualIds })
    expect(mutualLine([tim], person(['tim']))).toBe('Befreundet mit Tim')
    expect(mutualLine([], person(['a', 'b']))).toBe('2 gemeinsame Freunde')
  })
})
