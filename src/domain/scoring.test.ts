import { describe, expect, it } from 'vitest'
import { collect, emptyCollection, scoreCheckIn, type ScoreInput } from './scoring'

function input(overrides: Partial<ScoreInput> = {}): ScoreInput {
  const collection = emptyCollection()
  collect(collection, { venueId: 'hardau', leagueId: 'uh-lupl-m', canton: 'ZH', sport: 'unihockey' })
  return {
    venueId: 'hardau',
    leagueId: 'uh-lupl-m',
    canton: 'ZH',
    sport: 'unihockey',
    ownMatch: false,
    friendPlays: false,
    friendsPresent: 0,
    collection,
    scoredToday: 0,
    ...overrides,
  }
}

describe('scoreCheckIn', () => {
  it('gibt 10 Punkte für ein Spiel ohne Neues', () => {
    expect(scoreCheckIn(input())).toEqual({ lines: [{ key: 'visit', points: 10 }], total: 10 })
  })

  it('addiert alle einmaligen Boni beim allerersten Spiel', () => {
    const result = scoreCheckIn(input({ collection: emptyCollection() }))
    expect(result.total).toBe(10 + 15 + 20 + 25 + 30)
    expect(result.lines.map((l) => l.key)).toEqual(['visit', 'newVenue', 'newLeague', 'newCanton', 'newSport'])
  })

  it('wertet jeden Bonus einzeln', () => {
    expect(scoreCheckIn(input({ venueId: 'axa' })).total).toBe(10 + 15)
    expect(scoreCheckIn(input({ leagueId: 'uh-nlb-m' })).total).toBe(10 + 20)
    expect(scoreCheckIn(input({ canton: 'SH' })).total).toBe(10 + 25)
    expect(scoreCheckIn(input({ sport: 'handball' })).total).toBe(10 + 30)
  })

  it('gibt +10, wenn ein Freund spielt – einmal pro Spiel', () => {
    expect(scoreCheckIn(input({ friendPlays: true })).total).toBe(20)
  })

  it('gibt +5 pro eingechecktem Freund, höchstens +15', () => {
    expect(scoreCheckIn(input({ friendsPresent: 1 })).total).toBe(15)
    expect(scoreCheckIn(input({ friendsPresent: 3 })).total).toBe(25)
    expect(scoreCheckIn(input({ friendsPresent: 6 })).total).toBe(25)
  })

  it('wertet höchstens drei Spiele pro Tag', () => {
    expect(scoreCheckIn(input({ scoredToday: 2 })).total).toBe(10)
    expect(scoreCheckIn(input({ scoredToday: 3, collection: emptyCollection() }))).toEqual({
      lines: [],
      total: 0,
      unscored: 'dailyLimit',
    })
  })

  it('gibt keine Punkte für eigene Spiele', () => {
    expect(scoreCheckIn(input({ ownMatch: true, friendPlays: true, friendsPresent: 2 }))).toEqual({
      lines: [],
      total: 0,
      unscored: 'ownMatch',
    })
  })
})

describe('Ort ohne Standort', () => {
  it('gibt keine Punkte für Halle und Kanton und sammelt sie nicht', () => {
    const collection = emptyCollection()
    const result = scoreCheckIn(input({ collection, venueId: 'offen', approx: true }))
    expect(result.lines.map((l) => l.key)).toEqual(['visit', 'newLeague', 'newSport'])
    collect(collection, { venueId: 'offen', leagueId: 'uh-lupl-m', canton: 'ZH', sport: 'unihockey', approx: true })
    expect(collection.venues.size).toBe(0)
    expect(collection.cantons.size).toBe(0)
    expect(collection.leagues.has('uh-lupl-m')).toBe(true)
  })
})
