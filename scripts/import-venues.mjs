// Lädt benannte Sportanlagen eines Kantons aus OpenStreetMap (Overpass) und
// schreibt sie nach src/data/mock/venues-osm.json.
//
//   node scripts/import-venues.mjs            Kanton Zürich
//   node scripts/import-venues.mjs CH-BE      anderer Kanton
//   OVERPASS_URL=https://… node scripts/…     anderer Overpass-Server
//
// Daten: © OpenStreetMap-Mitwirkende, ODbL.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const ENDPOINT = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter'

const venuesQuery = (iso) => `[out:json][timeout:150];area["ISO3166-2"="${iso}"]->.a;(
  nwr(area.a)["leisure"~"^(sports_centre|stadium|sports_hall)$"]["name"];
  nwr(area.a)["leisure"="pitch"]["name"]["sport"~"soccer|handball|volleyball|floorball"];
  nwr(area.a)["building"~"^(sports_hall|sports_centre|stadium)$"]["name"];
);out center tags;`
const townsQuery = (iso) => `[out:json][timeout:150];area["ISO3166-2"="${iso}"]->.a;rel(area.a)["boundary"="administrative"]["admin_level"="8"];out geom;`

async function overpass(query) {
  const response = await fetch(ENDPOINT, { method: 'POST', body: new URLSearchParams({ data: query }) })
  const text = await response.text()
  if (!response.ok || !text.trimStart().startsWith('{')) throw new Error(`Overpass antwortet nicht mit Daten (${response.status}): ${text.slice(0, 200)}`)
  return JSON.parse(text)
}

// Strahl nach Osten: ungerade Anzahl Schnitte mit den Grenzabschnitten heisst innen.
// Die Reihenfolge der Abschnitte spielt dabei keine Rolle.
function inside(lat, lng, relation) {
  let crossings = 0
  for (const member of relation.members ?? []) {
    if (member.type !== 'way' || member.role === 'inner' || !member.geometry) continue
    for (let i = 1; i < member.geometry.length; i++) {
      const a = member.geometry[i - 1]
      const b = member.geometry[i]
      if (a.lat > lat !== b.lat > lat && lng < a.lon + ((lat - a.lat) / (b.lat - a.lat)) * (b.lon - a.lon)) crossings++
    }
  }
  return crossings % 2 === 1
}

const metres = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180))
const key = (text) => text.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim()

/** Macht aus den Overpass-Antworten Hallen im Format der App */
export function transform(venueData, townData, canton, curated = []) {
  const towns = townData.elements.filter((e) => e.tags?.name)
  const result = []
  for (const element of venueData.elements) {
    const tags = element.tags ?? {}
    const lat = element.lat ?? element.center?.lat
    const lng = element.lon ?? element.center?.lon
    if (!tags.name || lat == null || lng == null) continue
    const city = tags['addr:city'] ?? towns.find((town) => inside(lat, lng, town))?.tags.name
    if (!city) continue
    const outdoor = tags.leisure === 'pitch' || tags.leisure === 'stadium' || tags.building === 'stadium'
    const venue = {
      id: `osm-${element.type[0]}${element.id}`,
      name: tags.name,
      city,
      canton,
      kind: outdoor ? 'stadion' : 'halle',
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
    }
    // Gleicher Ort schon vorhanden: von Hand gepflegt oder mehrfach in OSM (Gebäude und Anlage)
    const known = [...curated, ...result].some((v) => metres(v, venue) < 150 || (key(v.name) === key(venue.name) && key(v.city) === key(venue.city)))
    if (!known) result.push(venue)
  }
  return result.sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const iso = process.argv[2] ?? 'CH-ZH'
  const curated = JSON.parse(readFileSync(new URL('../src/data/mock/venues.json', import.meta.url), 'utf8'))
  const venues = transform(await overpass(venuesQuery(iso)), await overpass(townsQuery(iso)), iso.slice(3), curated)
  writeFileSync(new URL('../src/data/mock/venues-osm.json', import.meta.url), JSON.stringify(venues, null, 1) + '\n')
  console.log(`${venues.length} Sportanlagen für ${iso} geschrieben.`)
}
