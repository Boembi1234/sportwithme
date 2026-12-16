// Erzeugt vereinfachte SVG-Pfade der 26 Kantone und der grossen Seen aus
// dem TopoJSON von swiss-maps (Interactive Things, Daten: swisstopo).
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const topo = JSON.parse(readFileSync(require.resolve('swiss-maps/2026/ch-combined.json'), 'utf8'))
const out = join(dirname(fileURLToPath(import.meta.url)), '../src/data/geo/cantons.json')

// BFS-Nummer -> Kürzel
const CODES = ['ZH', 'BE', 'LU', 'UR', 'SZ', 'OW', 'NW', 'GL', 'ZG', 'FR', 'SO', 'BS', 'BL', 'SH', 'AR', 'AI', 'SG', 'GR', 'AG', 'TG', 'TI', 'VD', 'VS', 'NE', 'GE', 'JU']

const WIDTH = 358
const TOLERANCE = 0.45 // Pixel

// Bögen entpacken (Delta-Kodierung) und in Pixel umrechnen
const { scale, translate } = topo.transform
const lonLat = topo.arcs.map((arc) => {
  let x = 0
  let y = 0
  return arc.map(([dx, dy]) => {
    x += dx
    y += dy
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]]
  })
})

const all = lonLat.flat()
const minLon = Math.min(...all.map((p) => p[0]))
const maxLon = Math.max(...all.map((p) => p[0]))
const minLat = Math.min(...all.map((p) => p[1]))
const maxLat = Math.max(...all.map((p) => p[1]))
// Flächentreue genügt hier nicht, aber die Breiten-Korrektur hält die Form
const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180)
const factor = WIDTH / ((maxLon - minLon) * k)
const HEIGHT = Math.ceil((maxLat - minLat) * factor)
const project = ([lon, lat]) => [(lon - minLon) * k * factor, (maxLat - lat) * factor]

// Douglas-Peucker je Bogen: gemeinsame Grenzen bleiben deckungsgleich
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

const arcs = lonLat.map((arc) => simplify(arc.map(project)))
const arc = (i) => (i >= 0 ? arcs[i] : [...arcs[~i]].reverse())
const r = (n) => Math.round(n * 10) / 10

function ringPath(ring) {
  const points = []
  for (const index of ring) {
    const part = arc(index)
    points.push(...(points.length ? part.slice(1) : part))
  }
  if (points.length < 4) return ''
  return 'M' + points.map(([x, y]) => `${r(x)} ${r(y)}`).join('L') + 'Z'
}

function geometryPath(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.arcs] : geometry.arcs
  return polygons.map((rings) => rings.map(ringPath).join('')).join('')
}

const cantons = topo.objects.cantons.geometries
  .map((g) => ({ id: CODES[g.id - 1], d: geometryPath(g) }))
  .sort((a, b) => a.id.localeCompare(b.id))
const lakes = topo.objects.lakes.geometries.map(geometryPath).filter((d) => d.length > 40)

writeFileSync(out, JSON.stringify({ width: WIDTH, height: HEIGHT, projection: { minLon, maxLat, k, factor }, cantons, lakes }) + '\n')
console.log(`${cantons.length} Kantone, ${lakes.length} Seen, ${WIDTH} x ${HEIGHT}, ${Math.round(readFileSync(out).length / 1024)} kB`)
