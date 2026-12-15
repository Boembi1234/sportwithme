import { describe, expect, it } from 'vitest'
import shapes from '../data/geo/canton-shapes.json'
import { cantonAt, type CantonShape } from './geo'

const all = shapes as CantonShape[]

describe('Kanton aus Koordinaten', () => {
  it('findet den Kanton von Hallen aus dem Kalender', () => {
    expect(cantonAt(46.922333, 7.628614, all)).toBe('BE') // Biglen
    expect(cantonAt(46.856313, 9.517604, all)).toBe('GR') // Chur
    expect(cantonAt(47.17482, 8.522528, all)).toBe('ZG') // Zug
    expect(cantonAt(47.3596, 8.725532, all)).toBe('ZH') // Uster
    expect(cantonAt(47.41299, 9.36941, all)).toBe('SG') // St. Gallen
    expect(cantonAt(47.56134, 9.106678, all)).toBe('TG') // Weinfelden
    expect(cantonAt(46.2044, 6.1432, all)).toBe('GE')
    expect(cantonAt(47.5596, 7.5886, all)).toBe('BS')
  })

  it('gibt ausserhalb der Schweiz nichts zurück', () => {
    expect(cantonAt(48.1351, 11.582, all)).toBeNull() // München
    expect(cantonAt(47.6779, 9.1732, all)).toBeNull() // Konstanz
  })
})
