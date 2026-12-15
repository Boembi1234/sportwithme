// Erzeugt vereinfachte Kantonsflächen in Längen- und Breitengraden, damit
// die App zu einer Koordinate den Kanton bestimmen kann (z. B. für Hallen
// aus einem Kalender-Abo). Quelle: swiss-maps (Interactive Things, swisstopo).
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const topo = JSON.parse(readFileSync(require.resolve('swiss-maps/2026/ch-combined.json'), 'utf8'))
const out = new URL('../src/data/geo/canton-shapes.json', import.meta.url)
const CODES = ['ZH', 'BE', 'LU', 'UR', 'SZ', 'OW', 'NW', 'GL', 'ZG', 'FR', 'SO', 'BS', 'BL', 'SH', 'AR', 'AI', 'SG', 'GR', 'AG', 'TG', 'TI', 'VD', 'VS', 'NE', 'GE', 'JU']
const TOLERANCE = 0.0015 // Grad, rund 150 m

const { scale, translate } = topo.transform
const decoded = topo.arcs.map((arc) => {
  let x = 0
  let y = 0
  return arc.map(([dx, dy]) => {
    x += dx
    y += dy
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]]
  })
})

function simplify(points) {
  if (points.length <= 2) return points
  const keep = new Array(points.length).fill(false)
  keep[0] = keep[points.length - 1] = true
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = points[a]
    const [bx, by] = points[b]
    const len = Math.hypot(bx - ax, by - ay) || 1
    let worst = 0
    let index = -1
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i]
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len
      if (d > worst) {
        worst = d
        index = i
      }
    }
    if (worst > TOLERANCE) {
      keep[index] = true
      stack.push([a, index], [index, b])
    }
  }
  return points.filter((_, i) => keep[i])
}

// Gemeinsame Grenzen werden je Bogen vereinfacht und bleiben deckungsgleich
const arcs = decoded.map(simplify)
const arc = (i) => (i >= 0 ? arcs[i] : [...arcs[~i]].reverse())
const round = (n) => Math.round(n * 10000) / 10000

function ring(indices) {
  const points = []
  for (const index of indices) {
    const part = arc(index)
    points.push(...(points.length ? part.slice(1) : part))
  }
  return points.map(([lon, lat]) => [round(lon), round(lat)])
}

const cantons = topo.objects.cantons.geometries.map((g) => {
  const polygons = g.type === 'Polygon' ? [g.arcs] : g.arcs
  return { id: CODES[g.id - 1], rings: polygons.flatMap((rings) => rings.map(ring)).filter((r) => r.length >= 4) }
})
writeFileSync(out, JSON.stringify(cantons) + '\n')
console.log(`${cantons.length} Kantone, ${Math.round(readFileSync(out).length / 1024)} kB`)
