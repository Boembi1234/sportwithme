import { describe, expect, it } from 'vitest'
import { groupPins } from './cluster'
import type { PinData } from './Pin'

const pin = (venueId: string, lat: number, lng: number): PinData => ({
  venueId,
  name: venueId,
  lat,
  lng,
  count: 1,
  sport: 'fussball',
  people: [],
})

const letzigrund = pin('letzigrund', 47.3828, 8.504)
const utogrund = pin('utogrund', 47.3768, 8.4998)
const axa = pin('axa', 47.4958, 8.7462)

describe('groupPins', () => {
  it('fasst nahe Hallen bei kleinem Zoom zusammen', () => {
    const groups = groupPins([letzigrund, utogrund, axa], 10, null)
    expect(groups.map((g) => g.members.length).sort()).toEqual([1, 2])
  })

  it('trennt sie wieder, sobald genug Platz ist', () => {
    expect(groupPins([letzigrund, utogrund, axa], 14, null)).toHaveLength(3)
  })

  it('lässt die gewählte Halle für sich stehen', () => {
    const groups = groupPins([letzigrund, utogrund], 10, 'utogrund')
    expect(groups).toHaveLength(2)
  })
})
