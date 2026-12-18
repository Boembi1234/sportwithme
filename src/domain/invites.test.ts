import { describe, expect, it } from 'vitest'
import { answerText, dueInvites } from './invites'
import type { InvitationStatus } from './types'

const at = new Date('2026-12-18T10:00:00Z')
const plan = (id: string, start: string, mine: 'organizer' | InvitationStatus) => ({ mine, info: { start: new Date(start), match: { id } } }) as never

describe('dueInvites', () => {
  it('zeigt offene Einladungen, früheste zuerst', () => {
    const list = dueInvites([plan('b', '2026-12-27T17:00:00Z', 'open'), plan('a', '2026-12-20T17:00:00Z', 'open')], at)
    expect(list.map((p) => p.info.match.id)).toEqual(['a', 'b'])
  })

  it('holt «Vielleicht» erst zwei Tage vor dem Spiel zurück', () => {
    expect(dueInvites([plan('a', '2026-12-27T17:00:00Z', 'maybe')], at)).toHaveLength(0)
    expect(dueInvites([plan('a', '2026-12-19T17:00:00Z', 'maybe')], at)).toHaveLength(1)
  })

  it('lässt Beantwortetes, eigene Abmachungen und Vergangenes weg', () => {
    const list = dueInvites(
      [plan('a', '2026-12-19T17:00:00Z', 'going'), plan('b', '2026-12-19T17:00:00Z', 'declined'), plan('c', '2026-12-19T17:00:00Z', 'organizer'), plan('d', '2026-12-17T17:00:00Z', 'open')],
      at,
    )
    expect(list).toHaveLength(0)
  })
})

describe('answerText', () => {
  it('nennt, was die Antwort bewirkt', () => {
    expect(answerText('going', 'Lena')).toBe('Zugesagt. Lena sieht es, und es steht in deinem Kalender.')
    expect(answerText('declined', 'Lena')).toBe('Abgesagt. Lena sieht es.')
    expect(answerText('maybe', 'Lena')).toMatch(/^Gemerkt/)
  })
})
