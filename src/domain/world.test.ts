import { describe, expect, it } from 'vitest'
import { pendingReport, playerSeasons } from './reports'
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

describe('Spielberichte', () => {
  it('fasst mehrere Berichte zum selben Spiel zu einem Beitrag zusammen', () => {
    const world = buildWorld(
      raw({ reports: [report('tim', '2026-12-12T21:00:00.000Z'), report('me', '2026-12-12T22:00:00.000Z')] }),
    )
    const posts = world.feed.filter((item) => item.kind === 'report')
    expect(posts).toHaveLength(1)
    // mein Bericht steht zuerst, der Beitrag trägt die Zeit des jüngsten Berichts
    expect(posts[0].info.reports.map((r) => r.user.id)).toEqual(['me', 'tim'])
    expect(posts[0].at.toISOString()).toBe('2026-12-12T22:00:00.000Z')
  })

  it('zählt Applaus pro Spiel und merkt sich meinen', () => {
    const world = buildWorld(
      raw({
        reports: [report('tim', '2026-12-12T21:00:00.000Z')],
        applause: [
          { userId: 'nina', matchId: 'm1' },
          { userId: 'me', matchId: 'm1' },
        ],
      }),
    )
    const info = world.matchById.get('m1')!
    expect(info.applause).toBe(2)
    expect(info.applaudedByMe).toBe(true)
  })

  it('nimmt das Resultat aus dem Bericht, wenn kein offizielles vorliegt', () => {
    const world = buildWorld(
      raw({ reports: [{ ...report('me', '2026-12-12T22:00:00.000Z'), result: { home: 5, away: 3 } }] }),
    )
    expect(world.matchById.get('m1')!.result).toEqual({ home: 5, away: 3 })
  })

  it('meldet ein eigenes, beendetes Spiel ohne Bericht als offen', () => {
    const after = new Date('2026-12-13T10:00:00.000Z')
    expect(pendingReport(buildWorld(raw()), after)?.match.id).toBe('m1')
    // während des Spiels und mit Bericht ist nichts offen
    expect(pendingReport(buildWorld(raw()), new Date('2026-12-12T19:00:00.000Z'))).toBeNull()
    expect(pendingReport(buildWorld(raw({ reports: [report('me', '2026-12-12T22:00:00.000Z')] })), after)).toBeNull()
  })

  it('summiert meine Werte für das Profil', () => {
    const world = buildWorld(raw({ reports: [report('me', '2026-12-12T22:00:00.000Z', { goals: 2, assists: 1, penalty: 4 })] }))
    expect(playerSeasons(world)).toEqual([{ sport: 'unihockey', games: 1, totals: { goals: 2, assists: 1, penalty: 4 } }])
  })
})

describe('Einladungen', () => {
  it('zeigt meine Einladungen mit Status und lässt Zusagen hingehen', () => {
    const world = buildWorld(
      raw({
        invitations: [
          { fromUserId: 'me', toUserId: 'nina', matchId: 'm1', status: 'going' },
          { fromUserId: 'me', toUserId: 'tim', matchId: 'm1', status: 'declined' },
        ],
      }),
    )
    const info = world.matchById.get('m1')!
    expect(info.invited.map((i) => [i.user.id, i.status])).toEqual([
      ['nina', 'going'],
      ['tim', 'declined'],
    ])
    expect(info.friendsGoing.map((u) => u.id)).toEqual(['nina'])
  })

  it('führt nur offene Einladungen an mich', () => {
    const open = buildWorld(raw({ invitations: [{ fromUserId: 'nina', toUserId: 'me', matchId: 'm1', status: 'open' }] }))
    expect(open.matchById.get('m1')!.invitedBy.map((u) => u.id)).toEqual(['nina'])
    const answered = buildWorld(raw({ invitations: [{ fromUserId: 'nina', toUserId: 'me', matchId: 'm1', status: 'declined' }] }))
    expect(answered.matchById.get('m1')!.invitedBy).toEqual([])
  })
})

describe('Abmachen', () => {
  it('zeigt die ganze Gruppe einer Abmachung, in der ich eingeladen bin, mit Treffpunkt', () => {
    const world = buildWorld(
      raw({
        invitations: [
          { fromUserId: 'nina', toUserId: 'me', matchId: 'm1', status: 'open' },
          { fromUserId: 'nina', toUserId: 'tim', matchId: 'm1', status: 'going' },
          { fromUserId: 'nina', toUserId: 'fremd', matchId: 'm1', status: 'open' },
          // Eine Abmachung, an der ich nicht beteiligt bin
          { fromUserId: 'tim', toUserId: 'nina', matchId: 'm1', status: 'open' },
        ],
        meetups: [{ fromUserId: 'nina', matchId: 'm1', note: '18:30 beim Eingang' }],
      }),
    )
    expect(world.plans).toHaveLength(1)
    const [plan] = world.plans
    expect(plan.organizer.id).toBe('nina')
    expect(plan.note).toBe('18:30 beim Eingang')
    expect(plan.mine).toBe('open')
    // Veranstalterin zuerst, dann wer kommt, dann wer offen ist
    expect(plan.members.map((m) => [m.user.id, m.status])).toEqual([
      ['nina', 'organizer'],
      ['tim', 'going'],
      ['me', 'open'],
    ])
    expect(plan.others).toBe(1)
  })
})

