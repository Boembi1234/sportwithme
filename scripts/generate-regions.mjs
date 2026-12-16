// Erzeugt SVG-Pfade für die Länder Europas (Natural Earth über world-atlas)
// und die 16 deutschen Bundesländer (deutschlandGeoJSON, Daten: DIVA-GIS).
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { feature } from 'topojson-client'

const require = createRequire(import.meta.url)
const here = dirname(fileURLToPath(import.meta.url))
const WIDTH = 358

// ISO-numerisch -> [Kürzel, Name] für Europa
const EUROPE = {
  '008': ['AL', 'Albanien'], '020': ['AD', 'Andorra'], '040': ['AT', 'Österreich'], '056': ['BE', 'Belgien'],
  '070': ['BA', 'Bosnien und Herzegowina'], '100': ['BG', 'Bulgarien'], '112': ['BY', 'Belarus'], '191': ['HR', 'Kroatien'],
  '196': ['CY', 'Zypern'], '203': ['CZ', 'Tschechien'], '208': ['DK', 'Dänemark'], '233': ['EE', 'Estland'],
  '246': ['FI', 'Finnland'], '250': ['FR', 'Frankreich'], '276': ['DE', 'Deutschland'], '300': ['GR', 'Griechenland'],
  '348': ['HU', 'Ungarn'], '352': ['IS', 'Island'], '372': ['IE', 'Irland'], '380': ['IT', 'Italien'],
  '428': ['LV', 'Lettland'], '438': ['LI', 'Liechtenstein'], '440': ['LT', 'Litauen'], '442': ['LU', 'Luxemburg'],
  '470': ['MT', 'Malta'], '498': ['MD', 'Moldau'], '492': ['MC', 'Monaco'], '499': ['ME', 'Montenegro'],
  '528': ['NL', 'Niederlande'], '807': ['MK', 'Nordmazedonien'], '578': ['NO', 'Norwegen'], '616': ['PL', 'Polen'],
  '620': ['PT', 'Portugal'], '642': ['RO', 'Rumänien'], '674': ['SM', 'San Marino'], '688': ['RS', 'Serbien'],
  '703': ['SK', 'Slowakei'], '705': ['SI', 'Slowenien'], '724': ['ES', 'Spanien'], '752': ['SE', 'Schweden'],
  '756': ['CH', 'Schweiz'], '804': ['UA', 'Ukraine'], '826': ['GB', 'Vereinigtes Königreich'], '-99': ['XK', 'Kosovo'],
}

function projector([minLon, minLat, maxLon, maxLat]) {
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180)
  const factor = WIDTH / ((maxLon - minLon) * k)
  const height = Math.ceil((maxLat - minLat) * factor)
  const project = ([lon, lat]) => [(lon - minLon) * k * factor, (maxLat - lat) * factor]
  return { width: WIDTH, height, projection: { minLon, maxLat, k, factor }, project }
}

function path(geometry, project, minStep) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  let d = ''
  for (const poly of polys)
    for (const ring of poly) {
      const pts = []
      for (const p of ring.map(project)) {
        const last = pts[pts.length - 1]
        if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= minStep) pts.push(p)
      }
      if (pts.length < 3) continue
      d += 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z'
    }
  return d
}

// Europa: Ausschnitt ohne Russland-Osten und Atlantikinseln
const world = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'))
const eu = projector([-24.5, 34.5, 40, 71.5])
const countries = feature(world, world.objects.countries).features.flatMap((f) => {
  const known = EUROPE[f.id] ?? (f.properties.name === 'Kosovo' ? EUROPE['-99'] : null)
  if (!known && f.properties.name !== 'Russia' && f.properties.name !== 'Turkey') return []
  const [id, name] = known ?? [f.properties.name === 'Russia' ? 'RU' : 'TR', f.properties.name === 'Russia' ? 'Russland' : 'Türkei']
  return [{ id, name, d: path(f.geometry, eu.project, 0.6), collectable: Boolean(known) }]
})
writeFileSync(
  join(here, '../src/data/geo/europe.json'),
  JSON.stringify({ width: eu.width, height: eu.height, projection: eu.projection, countries }) + '\n',
)

// Deutschland: 16 Bundesländer
const de = JSON.parse(readFileSync(join(here, 'data/de-bundeslaender.geo.json'), 'utf8'))
const dp = projector([5.8, 47.25, 15.1, 55.1])
const states = de.features.map((f) => ({ id: f.properties.id.replace('DE-', ''), name: f.properties.name, d: path(f.geometry, dp.project, 0.5) }))
writeFileSync(
  join(here, '../src/data/geo/germany.json'),
  JSON.stringify({ width: dp.width, height: dp.height, projection: dp.projection, states }) + '\n',
)
// Nur Namen, klein genug für das App-Paket; die Pfade lädt die Karte nach
writeFileSync(
  join(here, '../src/data/geo/region-names.json'),
  JSON.stringify({
    countries: Object.fromEntries(countries.filter((c) => c.collectable).map((c) => [c.id, c.name])),
    germany: Object.fromEntries(states.map((s) => [s.id, s.name])),
  }) + '\n',
)
console.log(`${countries.length} Länder, ${states.length} Bundesländer`)
