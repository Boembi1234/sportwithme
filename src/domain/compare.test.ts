import { describe, expect, it } from 'vitest'
import { compare, sharedMilestone } from './compare'
import { buildWorld, type RawData } from './world'

const START = '2026-12-12T18:00:00.000Z'

function raw(overrides: Partial<RawData> = {}): RawData {
  return {
    venues: [{ id: 'v1', name: 'Halle', city: 'Egg', canton: 'ZH', kind: 'halle', lat: 47.3, lng: 8.7 }],
    leagues: [{ id: 'l1', sport: 'unihockey', name: 'NLB Männer' }],
    teams: [
      { id: 'home', name: 'Heim', leagueId: 'l1', venueId: 'v1' },
      { id: 'away', name: 'Gast', leagueId: 'l1', venueId: null },
    ],
    users: [
      { id: 'me', name: 'Robin Keller', initials: 'RK', teamIds: ['home'], isMe: true },
      { id: 'tim', name: 'Tim Widmer', initials: 'TW', teamIds: ['home'] },
      { id: 'nina', name: 'Nina Schmid', initials: 'NS', teamIds: [] },
    ],
    matches: [{ id: 'm1', leagueId: 'l1', homeTeamId: 'home', awayTeamId: 'away', venueId: 'v1', start: START }],
    attendances: [],
    matchPlayers: [],
    comments: [],
    cheers: [],
    resultFlags: [],
    blocks: [], roster: [], spotFollows: [], potmVotes: [], friendRequests: { incoming: [], outgoing: [] },
    checkIns: [],
    reports: [],
    applause: [],
    invitations: [],
    meetups: [],
    teamInvites: [],
    ...overrides,
  }
}

const report = (userId: string, at: string, stats = { goals: 1, assists: 0, penalty: 2 }) => ({ userId, matchId: 'm1', at, stats })

const AT = new Date('2026-12-13T12:00:00.000Z')

describe('Ihr im Vergleich', () => {
  it('zählt gemeinsam gespielte Spiele und Siege', () => {
    const world = buildWorld(
      raw({
        reports: [
          { ...report('me', '2026-12-12T21:00:00.000Z'), result: { home: 5, away: 3 } },
          report('tim', '2026-12-12T21:10:00.000Z', { goals: 3, assists: 0, penalty: 0 }),
        ],
      }),
    )
    const c = compare(world, 'tim', AT)
    expect(c.counts.teammates).toBe(1)
    expect(c.winsTogether).toBe(1)
    expect(c.rows.find((r) => r.label === 'Tore')).toEqual({ label: 'Tore', me: 1, them: 3 })
  })

  it('erkennt, wenn eine Person beim eigenen Spiel zugeschaut hat', () => {
    const world = buildWorld(
      raw({
        reports: [{ ...report('me', '2026-12-12T21:00:00.000Z'), result: { home: 5, away: 3 } }],
        checkIns: [{ userId: 'nina', matchId: 'm1', at: '2026-12-12T18:30:00.000Z' }],
      }),
    )
    expect(compare(world, 'nina', AT).counts.theyWatched).toBe(1)
    expect(compare(world, 'tim', AT).shared).toHaveLength(0)
  })

  it('meldet keinen Meilenstein vor dem fünften gemeinsamen Spiel', () => {
    const world = buildWorld(
      raw({ reports: [report('me', '2026-12-12T21:00:00.000Z'), report('tim', '2026-12-12T21:10:00.000Z')] }),
    )
    const tim = world.friends.find((u) => u.id === 'tim')!
    expect(sharedMilestone(world, world.matches[0], tim, AT)).toBeNull()
  })
})
