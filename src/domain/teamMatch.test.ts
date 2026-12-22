import { describe, expect, it } from 'vitest'
import { findTeam, splitTeamName } from './teamMatch'

const t = (id: string, name: string, label?: string, opponent?: boolean) => ({ id, name, label, opponent })

describe('Team zum Namen aus einem Spielplan', () => {
  it('trennt den Zusatz vom Verein', () => {
    expect(splitTeamName('UHC Uster II')).toEqual({ club: 'UHC Uster', suffix: 'II' })
    expect(splitTeamName('Red Devils 3')).toEqual({ club: 'Red Devils', suffix: '3' })
    expect(splitTeamName('Schalke 04')).toEqual({ club: 'Schalke 04' })
  })

  it('findet «UHC Uster II» als Verein mit Bezeichnung', () => {
    expect(findTeam([t('a', 'UHC Uster'), t('b', 'UHC Uster', 'II')], 'UHC Uster II')?.id).toBe('b')
    expect(findTeam([t('b', 'UHC Uster', '2')], 'uhc uster II')?.id).toBe('b')
  })

  it('findet ein als Gegner angelegtes «UHC Uster II»', () => {
    expect(findTeam([t('g', 'UHC Uster II', undefined, true)], 'UHC Uster II')?.id).toBe('g')
  })

  it('verwechselt die erste nicht mit der zweiten Mannschaft', () => {
    expect(findTeam([t('b', 'UHC Uster', 'II')], 'UHC Uster')).toBeUndefined()
    expect(findTeam([t('b', 'UHC Uster', 'Herren 2')], 'UHC Uster', true)).toBeUndefined()
    expect(findTeam([t('a', 'UHC Uster')], 'UHC Uster II')).toBeUndefined()
    expect(findTeam([t('a', 'UHC Uster')], 'UHC Uster I')?.id).toBe('a')
  })

  it('zieht das Team mit Mitgliedern dem reinen Gegner vor', () => {
    expect(findTeam([t('g', 'UHC Uster II', undefined, true), t('b', 'UHC Uster', 'II')], 'UHC Uster II')?.id).toBe('b')
  })

  it('nimmt freie Bezeichnungen nur auf Wunsch', () => {
    const teams = [t('d', 'UHC Uster', 'Herren 2')]
    expect(findTeam(teams, 'UHC Uster II')).toBeUndefined()
    expect(findTeam(teams, 'UHC Uster II', true)?.id).toBe('d')
    expect(findTeam([t('e', 'UHC Uster', 'Herren')], 'UHC Uster', true)?.id).toBe('e')
    expect(findTeam([t('e', 'UHC Uster', '2. Mannschaft')], 'UHC Uster II', true)?.id).toBe('e')
  })
})
