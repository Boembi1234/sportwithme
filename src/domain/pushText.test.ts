import { describe, expect, it } from 'vitest'
import { pushMessage, pushUrl, type PushItem } from './pushText'

const now = new Date('2026-12-19T08:00:00Z')
const luca: PushItem = { ref: 'c:1', who: 'Luca Beispiel', what: 'Hallenschwinget Sirnach', sport: 'Schwingen', at: '2026-12-19T12:00:00+00:00', timed: true }
const game: PushItem = { ref: 'm:x y', who: 'Sara Muster', what: 'GC gegen Köniz', sport: 'unihockey', at: '2026-12-19T18:30:00+00:00', timed: true }

describe('Text der Mitteilungen', () => {
  it('sagt, wer wann antritt, in Schweizer Zeit', () => {
    expect(pushMessage('start', [luca], now)).toEqual({ title: 'Luca schwingt heute um 13:00', body: 'Hallenschwinget Sirnach. Jetzt anfeuern?', url: '/wettkampf/1' })
    expect(pushMessage('start', [{ ...luca, at: '2026-12-20T05:00:00+00:00', timed: false }], now).title).toBe('Luca schwingt morgen')
  })

  it('fasst mehrere Einsätze zusammen, der früheste zuerst', () => {
    const message = pushMessage('start', [game, luca], now)
    expect(message).toEqual({ title: 'Sara und Luca treten an', body: 'Luca schwingt heute um 13:00, Sara spielt heute um 19:30.', url: '/' })
    expect(pushMessage('start', [game, { ...game, who: 'Tim Test' }], now)).toEqual({ title: 'Sara und Tim spielen, heute um 19:30', body: 'GC gegen Köniz. Jetzt anfeuern?', url: '/spiel/x%20y' })
  })

  it('zeigt den Satz beim Anfeuern, sonst den Einsatz', () => {
    expect(pushMessage('cheer', [{ ...luca, who: 'Sara Muster', body: 'Hopp Luca!' }], now)).toEqual({ title: 'Sara feuert dich an', body: 'Hopp Luca!', url: '/wettkampf/1' })
    expect(pushMessage('cheer', [{ ...luca, who: 'Sara Muster' }], now).body).toBe('Hallenschwinget Sirnach, heute um 13:00')
    const many = pushMessage('cheer', ['Sara A', 'Tim B', 'Nina C', 'Jan D'].map((who, i) => ({ ...luca, who, body: i === 1 ? 'Hopp!' : undefined })), now)
    expect(many).toMatchObject({ title: 'Sara, Tim und 2 weitere feuern dich an', body: 'Tim: Hopp!' })
  })

  it('nennt Resultate und führt nach dem Einsatz auf Home', () => {
    expect(pushMessage('result', [{ ...luca, result: '2. Rang' }], now)).toMatchObject({ title: 'Luca: 2. Rang', body: 'Hallenschwinget Sirnach' })
    expect(pushMessage('result', [{ ...game, score: '5:3' }], now)).toMatchObject({ title: 'Sara hat das Spiel gepostet', body: 'GC gegen Köniz 5:3' })
    expect(pushMessage('result', [{ ...luca, result: '2. Rang' }, { ...game, score: '5:3' }], now)).toEqual({ title: 'Luca und Sara haben gepostet', body: 'Luca: 2. Rang, Sara: 5:3', url: '/' })
    expect(pushMessage('ask', [luca], now)).toMatchObject({ title: 'Wie lief es?', url: '/' })
  })

  it('kürzt lange Kommentare und kennt nur eigene Adressen', () => {
    expect(pushMessage('comment', [{ ref: 'm:1', who: 'Sara M', body: 'a'.repeat(400) }], now).body).toHaveLength(120)
    expect(pushUrl('t:team')).toBe('/')
    expect(pushUrl(undefined)).toBe('/')
  })
})
