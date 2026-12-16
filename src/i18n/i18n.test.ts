import { describe, expect, it } from 'vitest'
import de from './de.json'
import { t } from './index'

describe('t', () => {
  it('liest Texte aus de.json', () => {
    expect(t('tab.games')).toBe(de['tab.games'])
  })
  it('setzt Platzhalter ein', () => {
    expect(t('match.joinMeetup', { name: 'Lucas' })).toBe('Lucas Treffpunkt beitreten')
  })
  it('zeigt fehlende Schlüssel', () => {
    expect(t('gibt.es.nicht')).toBe('gibt.es.nicht')
  })
})
