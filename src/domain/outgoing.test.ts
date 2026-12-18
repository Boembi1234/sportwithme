import { describe, expect, it } from 'vitest'
import { comingText, sentPlans, tally } from './outgoing'
import type { InvitationStatus } from './types'

const at = new Date('2026-12-18T10:00:00Z')
const user = (id: string) => ({ id, name: id }) as never
const members = (...list: InvitationStatus[]) => [
  { user: user('ich'), status: 'organizer' as const },
  ...list.map((status, i) => ({ user: user(`f${i}`), status })),
]
const plan = (id: string, start: string, mine: 'organizer' | InvitationStatus, m = members('open')) =>
  ({ mine, members: m, others: 0, info: { start: new Date(start), match: { id } } }) as never

describe('sentPlans', () => {
  it('zeigt nur meine Einladungen zu kommenden Spielen, nächstes zuerst', () => {
    const list = sentPlans(
      [
        plan('b', '2026-12-27T17:00:00Z', 'organizer'),
        plan('a', '2026-12-20T17:00:00Z', 'organizer'),
        plan('alt', '2026-12-17T17:00:00Z', 'organizer'),
        plan('fremd', '2026-12-20T17:00:00Z', 'open'),
      ],
      at,
    )
    expect(list.map((p: { info: { match: { id: string } } }) => p.info.match.id)).toEqual(['a', 'b'])
  })

  it('lässt Treffpunkte ohne eingeladene Person weg', () => {
    expect(sentPlans([plan('a', '2026-12-20T17:00:00Z', 'organizer', members())], at)).toHaveLength(0)
  })
})

describe('tally', () => {
  it('teilt nach Antwort auf, ohne mich als Veranstalter', () => {
    const t = tally({ members: members('going', 'open', 'declined', 'going') })
    expect([t.going.length, t.open.length, t.declined.length]).toEqual([2, 1, 1])
  })

  it('zählt, wie viele von allen Eingeladenen kommen', () => {
    expect(comingText({ members: members('going', 'open', 'declined', 'going') })).toBe('2 von 4 kommen')
    expect(comingText({ members: members('going', 'open') })).toBe('1 von 2 kommt')
  })
})
