import { describe, expect, it } from 'vitest'
import { cardRecords, playedGames, seasonLines, seasonOf, SINGLE_GAMES } from './player'
import { buildWorld, type RawData } from './world'

function raw(overrides: Partial<RawData> = {}): RawData {
  return {
    venues: [{ id: 'v1', name: 'Halle', city: 'Egg', canton: 'ZH', kind: 'halle', lat: 47.3, lng: 8.7 }],
    leagues: [{ id: 'l1', sport: 'unihockey', name: 'NLB Männer' }],
    teams: [
      { id: 'club', name: 'UHC Egg', leagueId: 'l1', venueId: 'v1' },
      { id: 'rival', name: 'Rivalen', leagueId: 'l1', venueId: null },
      { id: 'firma', name: 'Firmenliga', leagueId: 'l1', venueId: null, guest: true },
      { id: 'plausch', name: 'Team Bühler', leagueId: 'l1', venueId: null, guest: true },
    ],
    users: [{ id: 'me', name: 'Robin Keller', initials: 'RK', teamIds: ['club', 'firma', 'plausch'], isMe: true }],
    matches: [
      { id: 'liga', leagueId: 'l1', homeTeamId: 'rival', awayTeamId: 'club', venueId: 'v1', start: '2026-12-05T18:00:00.000Z', result: { home: 2, away: 4 } },
      { id: 'f1', leagueId: 'l1', homeTeamId: 'firma', awayTeamId: 'rival', venueId: 'v1', start: '2026-12-06T18:00:00.000Z', result: { home: 3, away: 1 }, kind: 'pickup' },
      { id: 'p1', leagueId: 'l1', homeTeamId: 'plausch', awayTeamId: 'rival', venueId: 'v1', start: '2026-12-07T18:00:00.000Z', result: { home: 0, away: 5 }, kind: 'pickup' },
    ],
    attendances: [],
    matchPlayers: [],
    comments: [],
    cheers: [],
    resultFlags: [],
    blocks: [],
    roster: [],
    spotFollows: [],
    potmVotes: [],
    friendRequests: { incoming: [], outgoing: [] },
    checkIns: [],
    reports: ['liga', 'f1', 'p1'].map((matchId) => ({ userId: 'me', matchId, at: '2026-12-08T10:00:00.000Z', stats: { goals: 1 } })),
    applause: [],
    invitations: [],
    meetups: [],
    teamInvites: [],
    ...overrides,
  }
}

describe('Spielerkarte', () => {
  it('zeigt feste Teams einzeln und zählt einzelne Spiele zusammen', () => {
    const card = cardRecords(buildWorld(raw()), 'me')
    expect(card.teams.map((r) => r.team.id)).toEqual(['club'])
    expect(card.teams[0]).toMatchObject({ games: 1, won: 1 })
    expect(card.single).toEqual({ games: 2, won: 1 })
  })

  it('führt ein verlassenes Team nicht mehr auf der Karte, das Spiel bleibt im Verlauf', () => {
    const data = raw()
    data.users[0].teamIds = ['firma', 'plausch']
    // Der Bericht hat sich das Team gemerkt
    data.reports[0] = { ...data.reports[0], teamId: 'club' }
    const world = buildWorld(data)
    expect(cardRecords(world, 'me').teams).toEqual([])
    const game = playedGames(world, 'me').find((g) => g.info.match.id === 'liga')!
    // Auswärtsspiel: ohne gemerktes Team würde es dem Heimteam zugerechnet
    expect(game.team.id).toBe('club')
    expect(game.outcome).toBe('win')
  })

  it('fasst einzelne Spiele in den Saisonwerten in einer Zeile zusammen', () => {
    const world = buildWorld(raw())
    const games = playedGames(world, 'me')
    const lines = seasonLines(world, games, seasonOf(new Date('2026-12-08')))
    expect(lines.map((l) => [l.name, l.totals.games])).toEqual(
      expect.arrayContaining([
        ['UHC Egg', 1],
        [SINGLE_GAMES, 2],
      ]),
    )
    expect(lines).toHaveLength(2)
  })
})
