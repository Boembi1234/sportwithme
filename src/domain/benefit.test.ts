import { describe, expect, it } from 'vitest'
import { audienceText, placeAmong, rankText } from './benefit'

describe('placeAmong', () => {
  it('stellt mich bei Gleichstand vor die anderen', () => {
    expect(placeAmong(5, [7, 5, 2])).toBe(2)
    expect(placeAmong(0, [])).toBe(1)
    expect(placeAmong(1, [3, 3, 2])).toBe(4)
  })
})

describe('rankText', () => {
  it('meldet einen Aufstieg', () => {
    expect(rankText({ place: 2, before: 4, of: 6, by: 'Toren' })).toBe('Neu auf Platz 2 von 6 unter deinen Freunden, nach Toren')
  })

  it('nennt sonst nur den Platz', () => {
    expect(rankText({ place: 3, before: 3, of: 5, by: 'Spielen' })).toBe('Platz 3 von 5 unter deinen Freunden, nach Spielen')
  })
})

describe('audienceText', () => {
  it('nennt die ersten zwei und zählt den Rest', () => {
    expect(audienceText(['Lena', 'Jonas', 'Tim', 'Sara'])).toBe('Lena, Jonas und 2 weitere sehen es im Feed.')
    expect(audienceText(['Lena', 'Jonas', 'Tim'])).toBe('Lena, Jonas und 1 weitere Person sehen es im Feed.')
    expect(audienceText(['Lena', 'Jonas'])).toBe('Lena und Jonas sehen es im Feed.')
    expect(audienceText(['Lena'])).toBe('Lena sieht es im Feed.')
  })

  it('lädt ohne Crew zum Einladen ein', () => {
    expect(audienceText([])).toMatch(/^Noch sieht es niemand/)
  })
})
