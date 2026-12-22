import { describe, expect, it } from 'vitest'
import { friendGames, friendLine } from './friendGames'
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

describe('Nächste Spiele der Freunde', () => {
  it('zeigt kommende Spiele nach Datum, auch in zwei Monaten', () => {
    const list = friendGames(world(), AT)
    expect(list.map((g) => g.info.match.id)).toEqual(['bald', 'weit'])
    expect(list.map(friendLine)).toEqual(['Du und Nina spielen', 'Tim spielt'])
  })

  it('zählt auch, wer zuschaut, aber nie nur mich', () => {
    const w = world({ attendances: [{ userId: 'tim', matchId: 'bald' }, { userId: 'me', matchId: 'fremd' }] })
    expect(friendGames(w, AT).map(friendLine)).toEqual(['Du und Nina spielen, Tim schaut zu', 'Tim spielt'])
  })

  it('grenzt auf einen Kreis ein', () => {
    expect(friendGames(world(), AT, (u) => u.id === 'tim').map((g) => g.info.match.id)).toEqual(['weit'])
  })
})
