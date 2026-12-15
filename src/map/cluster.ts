import type { PinData } from './Pin'

export interface PinGroup {
  /** Halle, an deren Position die Gruppe steht */
  anchor: PinData
  members: PinData[]
}

/** Bildschirmposition in Pixeln bei gegebenem Zoom (Web-Mercator, 512er-Kacheln) */
function project(lng: number, lat: number, zoom: number): [number, number] {
  const size = 512 * 2 ** zoom
  const x = ((lng + 180) / 360) * size
  const rad = (lat * Math.PI) / 180
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * size
  return [x, y]
}

/**
 * Fasst Pins zusammen, die sich beim aktuellen Zoom überdecken würden.
 * Die gewählte Halle bleibt immer für sich.
 */
export function groupPins(pins: PinData[], zoom: number, selectedVenueId: string | null, minDistance = 44): PinGroup[] {
  const ordered = [...pins].sort(
    (a, b) =>
      Number(b.venueId === selectedVenueId) - Number(a.venueId === selectedVenueId) ||
      b.people.length - a.people.length ||
      b.count - a.count ||
      a.venueId.localeCompare(b.venueId),
  )
  const groups: (PinGroup & { at: [number, number] })[] = []
  for (const pin of ordered) {
    const at = project(pin.lng, pin.lat, zoom)
    const target =
      pin.venueId === selectedVenueId
        ? undefined
        : groups.find(
            (g) => g.anchor.venueId !== selectedVenueId && Math.hypot(g.at[0] - at[0], g.at[1] - at[1]) < minDistance,
          )
    if (target) target.members.push(pin)
    else groups.push({ anchor: pin, members: [pin], at })
  }
  return groups.map(({ anchor, members }) => ({ anchor, members }))
}
