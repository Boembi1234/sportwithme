import { metres } from './geo'
import { normalize } from './ics'

/**
 * Sucht den Standort einer Halle in den Antworten der Ortssuche von swisstopo.
 * Hier steht nur die Bewertung, abgefragt wird in `data/hallLookup.ts`.
 */

/** Eine Zeile aus der Antwort von swisstopo, soweit wir sie brauchen */
export interface RawPlace {
  label: string
  origin: string
  lat: number
  lon: number
}

export interface HallHit {
  name: string
  /** «Schulareal», «Gebäude», «Quartier», «Adresse» */
  kind: string
  town: string
  /** Kantonskürzel, falls die Antwort es nennt */
  canton: string | null
  lat: number
  lng: number
  /** Eine Anlage oder ein Gebäude, nicht nur ein Quartier oder eine Flur */
  site: boolean
}

export interface HallQuery {
  name: string
  city: string
  /** Strasse mit Hausnummer, falls der Kalender sie nennt */
  street?: string
}

/** Wörter, die nichts darüber sagen, welche Halle gemeint ist */
const GENERIC = new Set(
  (
    'halle hallen sporthalle turnhalle doppelturnhalle dreifachhalle dreifachsporthalle dreifachturnhalle zweifachhalle zweifachsporthalle mehrzweckhalle mzh eishalle eissporthalle kunsteisbahn eisbahn ' +
    'sportanlage sportplatz sportzentrum sportcenter stadion arena schulhaus schule schulanlage schulareal oberstufenschulhaus primarschulhaus primarschule sekundarschule oberstufe areal gebaeude ' +
    'salle salles omnisport omnisports sportive sportif polyvalente gymnastique gym site centre complexe stade patinoire halles ecole ecoles college batiment ' +
    'palestra palestre scuola scuole centro sportivo sportiva pista ' +
    'der die das dem den am im in an auf bei beim zum zur und de du des la le les et a au aux di del della l d st sankt saint ' +
    'einfach zweifach dreifach triple double'
  ).split(' '),
)

const words = (text: string) => normalize(text).split(' ').filter(Boolean)

/** «3fach», «A», «1-3», «II»: Teil der Halle, für den Standort ohne Bedeutung */
const isPart = (word: string) => /^\d/.test(word) || /^[a-z]$/.test(word) || /^i{2,3}$/.test(word)

/** Die Wörter, die eine Halle ausmachen: ohne Gattung, Ort und Hallenteil */
export function keyWords(name: string, city: string): string[] {
  const town = new Set(words(city))
  return words(name).filter((w) => !GENERIC.has(w) && !isPart(w) && !town.has(w))
}

/** Suchtexte von genau bis knapp; meist genügt der erste */
export function queriesFor({ name, city, street }: HallQuery): string[] {
  const town = city.trim()
  const plain = name
    .split(/\s+/)
    .filter((w) => !isPart(normalize(w)))
    .join(' ')
    .trim()
  const withTown = (text: string) => (town && !normalize(text).includes(normalize(town)) ? `${text} ${town}` : text)
  const key = keyWords(name, city).join(' ')
  return [...new Set([plain && withTown(plain), street && town ? `${street} ${town}` : '', key && town ? `${key} ${town}` : ''].filter((q) => q.length > 2))]
}

const KIND: [RegExp, string, boolean][] = [
  [/schul/i, 'Schulareal', true],
  [/sport|stadion|schwimm|eis/i, 'Sportanlage', true],
  [/geb(ae|ä)ude/i, 'Gebäude', true],
  [/quartier/i, 'Quartier', false],
  [/ort|flur|lokalname/i, 'Ortsteil', false],
]
const NEVER = /park(platz)?areal|parkplatz|grossregion|landschaft|haltestelle|strasse|bach|fluss|berg|h(ue|ü)gel|wald/i

/** Gebäude, die eine Halle im Namen führen, aber keine sind; «50m» ist eine Schiessanlage */
const OTHER_USE = /restaurant|hotel|kirche|kapelle|église|chiesa|friedhof|tiefgarage|parking|\b\d+\s?m\b/i

/** Eishalle, Stadion und Turnhalle am selben Ort sind drei verschiedene Hallen */
function family(name: string): 'eis' | 'stadion' | 'anlage' | 'andere' {
  if (/eis(sport)?halle|eisbahn|patinoire|pista di ghiaccio|curling/i.test(name)) return 'eis'
  if (/stadion|stade|stadio|sportplatz|terrain/i.test(name)) return 'stadion'
  if (/sportanlage/i.test(name)) return 'anlage'
  return 'andere'
}
function sameFamily(want: string, have: string): boolean {
  const [a, b] = [family(want), family(have)]
  return a === b || (a === 'anlage' && b !== 'eis') || (b === 'anlage' && a !== 'eis')
}

const text = (html: string) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .trim()

/** Macht aus einer Antwortzeile einen Treffer, oder nichts, wenn dort keine Halle stehen kann */
export function readPlace(place: RawPlace): HallHit | null {
  const at = { lat: place.lat, lng: place.lon }
  if (!Number.isFinite(at.lat) || !Number.isFinite(at.lng)) return null
  if (place.origin === 'address') {
    // «Sportweg 5 <b>8610 Uster</b>»
    const m = /^(.*?)\s*<b>\s*(\d{4})\s+(.*?)<\/b>/.exec(place.label)
    return m ? { name: text(m[1]), kind: 'Adresse', town: text(m[3]), canton: null, ...at, site: false } : null
  }
  if (place.origin !== 'gazetteer') return null
  // «<i>Schulareal</i> <b>Schulhaus Gartenhof</b> (BL) - Allschwil»
  const m = /^<i>(.*?)<\/i>\s*<b>(.*?)<\/b>\s*(?:\(([^)]*)\))?\s*(?:-\s*(.*))?$/.exec(place.label)
  if (!m || NEVER.test(m[1])) return null
  const kind = KIND.find(([pattern]) => pattern.test(m[1]))
  if (!kind) return null
  if (OTHER_USE.test(m[2])) return null
  return { name: text(m[2]), kind: kind[1], town: text(m[4] ?? ''), canton: /^[A-Z]{2}$/.test(m[3] ?? '') ? m[3] : null, ...at, site: kind[2] }
}

function sameTown(hit: HallHit, city: string): boolean {
  const want = normalize(city)
  if (!want) return false
  return hit.town.split(',').some((t) => {
    const town = normalize(t)
    return town === want || town.startsWith(`${want} `) || want.startsWith(`${town} `)
  })
}

/** Liegen zwei Treffer so nahe, meinen sie dieselbe Anlage */
const SAME_SITE_M = 200

export interface HallMatch {
  /** Eindeutig: derselbe Name in derselben Gemeinde, und nur einmal */
  sure: HallHit | null
  /** Vorschläge zum Auswählen, die besten zuerst */
  hits: HallHit[]
}

export function rateHits(query: HallQuery, places: RawPlace[]): HallMatch {
  const key = keyWords(query.name, query.city)
  const rated: { hit: HallHit; score: number; exact: boolean }[] = []
  for (const place of places) {
    const hit = readPlace(place)
    if (!hit || !sameTown(hit, query.city)) continue
    const have = keyWords(hit.name, query.city)
    const shared = key.filter((w) => have.includes(w)).length
    const street = Boolean(query.street) && hit.kind === 'Adresse' && normalize(hit.name) === normalize(query.street!)
    // Ohne gemeinsames Wort ist es irgendeine Anlage im selben Ort
    if (!street && shared === 0) continue
    // Ein zusätzliches Wort heisst oft: andere Anlage («Berufsschule … Buchholz»)
    const exact = street || (hit.site && key.length > 0 && shared === key.length && have.length === key.length && sameFamily(query.name, hit.name))
    const score = (exact ? 4 : 0) + (hit.site ? 2 : 0) + (key.length ? shared / key.length : 0) - (hit.kind === 'Adresse' && !street ? 1 : 0)
    // Dasselbe Gebäude steht oft zweimal im Verzeichnis
    const twin = rated.find((r) => metres(r.hit, hit) < SAME_SITE_M && (r.exact === exact || r.hit.name === hit.name))
    if (twin) {
      if (score > twin.score) Object.assign(twin, { hit, score, exact })
      continue
    }
    rated.push({ hit, score, exact })
  }
  rated.sort((a, b) => b.score - a.score)
  const exact = rated.filter((r) => r.exact)
  return { sure: exact.length === 1 ? exact[0].hit : null, hits: rated.slice(0, 4).map((r) => r.hit) }
}
