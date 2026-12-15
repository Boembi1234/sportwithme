/** Kantonsfläche: Ringe aus [Länge, Breite], Löcher und Exklaven inklusive */
export interface CantonShape {
  id: string
  rings: [number, number][][]
}

/** Gerade-Ungerade-Regel über alle Ringe: Löcher heben sich so von selbst auf */
function inside(lat: number, lng: number, rings: [number, number][][]) {
  let hit = false
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]
      const [xj, yj] = ring[j]
      if (yi > lat !== yj > lat && lng < xi + ((lat - yi) / (yj - yi)) * (xj - xi)) hit = !hit
    }
  }
  return hit
}

/** Kanton zu einer Koordinate, `null` ausserhalb der Schweiz */
export function cantonAt(lat: number, lng: number, shapes: CantonShape[]): string | null {
  return shapes.find((shape) => inside(lat, lng, shape.rings))?.id ?? null
}

/** Abstand in Metern, für kurze Distanzen genau genug */
export function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  return Math.hypot((a.lat - b.lat) * 111320, (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180))
}

/** Kantonsflächen erst laden, wenn sie gebraucht werden */
export async function loadCantonShapes(): Promise<CantonShape[]> {
  return (await import('../data/geo/canton-shapes.json')).default as CantonShape[]
}
