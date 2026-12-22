import type { Spot } from '../domain/calendarImport'
import { cantonAt, loadCantonShapes } from '../domain/geo'
import { normalize, streetFromLocation, venueFromLocation } from '../domain/ics'
import { queriesFor, rateHits, type HallMatch, type HallQuery, type RawPlace } from '../domain/hallSearch'

/**
 * Ortssuche des Bundes (geo.admin.ch, Daten: swisstopo). Sie braucht keinen
 * Schlüssel, erlaubt Abfragen aus dem Browser und das Speichern der Treffer
 * mit Quellenangabe. Es geht nur der Hallenname mit Ort hinaus.
 */
const SEARCH = 'https://api3.geo.admin.ch/rest/services/api/SearchServer'
const TIMEOUT_MS = 5000

interface Answer {
  results?: { attrs?: { label?: string; origin?: string; lat?: number; lon?: number } }[]
}

// Höchstens zwei Anfragen gleichzeitig: Der Dienst ist für alle da
let running = 0
const waiting: (() => void)[] = []
async function slot<T>(work: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((go) => waiting.push(go))
  else running++
  try {
    return await work()
  } finally {
    const next = waiting.shift()
    if (next) next()
    else running--
  }
}

function ask(text: string, origins: string): Promise<RawPlace[]> {
  return slot(async () => {
    const params = new URLSearchParams({ type: 'locations', origins, sr: '4326', limit: '15', searchText: text })
    const response = await fetch(`${SEARCH}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!response.ok) throw new Error(`Ortssuche antwortet mit ${response.status}`)
    const { results = [] } = (await response.json()) as Answer
    return results.flatMap(({ attrs: a }) => (a?.label && a.origin && a.lat != null && a.lon != null ? [{ label: a.label, origin: a.origin, lat: a.lat, lon: a.lon }] : []))
  })
}

const known = new Map<string, Promise<HallMatch>>()

/** Sucht eine Halle. Wirft, wenn der Dienst nicht erreichbar ist. */
export function lookupHall(query: HallQuery): Promise<HallMatch> {
  const key = JSON.stringify([query.name, query.city, query.street ?? ''])
  const before = known.get(key)
  if (before) return before
  const search = (async () => {
    let places: RawPlace[] = []
    for (const text of queriesFor(query)) {
      places = [...places, ...(await ask(text, 'gazetteer,address'))]
      const match = rateHits(query, places)
      if (match.sure) return match
    }
    return rateHits(query, places)
  })()
  known.set(key, search)
  // Beim nächsten Mal nochmals versuchen
  search.catch(() => known.delete(key))
  return search
}

/** Standort zu einem Ortstext aus dem Kalender, nur wenn er eindeutig ist; ohne Netz oder Treffer `null` */
export async function findSpot(location: string): Promise<Spot | null> {
  try {
    const { sure } = await lookupHall({ ...venueFromLocation(location), street: streetFromLocation(location) })
    const canton = sure && (sure.canton ?? cantonAt(sure.lat, sure.lng, await loadCantonShapes()))
    return sure && canton ? { lat: sure.lat, lng: sure.lng, canton } : null
  } catch {
    return null
  }
}

/** Mitte einer Ortschaft, damit die Karte in der Nähe beginnt */
export async function lookupTown(city: string): Promise<{ lat: number; lng: number } | null> {
  if (!city.trim()) return null
  const places = await ask(city, 'gazetteer,gg25,zipcode').catch(() => [])
  // Der Dorfkern («Ort») liegt näher bei den Hallen als die Mitte der Gemeindefläche
  const named = (html: string) => normalize(/<b>(.*?)(?:\s*\([A-Z]{2}\))?<\/b>/.exec(html)?.[1] ?? '') === normalize(city)
  const first = places.find((p) => /^<i>(ort|quartier)<\/i>/i.test(p.label) && named(p.label)) ?? places.find((p) => p.origin === 'gg25') ?? places[0]
  return first ? { lat: first.lat, lng: first.lon } : null
}
