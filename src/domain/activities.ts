import type { Activity } from './types'
import type { ActivityEntry, World } from './world'

/** Grenzen wie in der Datenbank (supabase/activities.sql) */
export const SPORT_MAX = 40
export const RESULT_MAX = 60
export const NOTE_MAX = 140
export const PLACE_MAX = 60

/**
 * Vorschläge für den eigenen Eintrag. Eine Sportart ist hier freier Text; die
 * Liste spart nur das Tippen. `example` steht im leeren Resultatfeld.
 */
const SUGGESTED: { name: string; example?: string }[] = [
  { name: 'Laufen', example: '10 km in 52:30' },
  { name: 'Velo', example: '64 km, 820 Höhenmeter' },
  { name: 'Wandern', example: '4 Stunden, 900 Höhenmeter' },
  { name: 'Schwimmen', example: '1500 m in 31:20' },
  { name: 'Fitness', example: 'Bankdrücken 80 kg' },
  { name: 'Ski' },
  { name: 'Langlauf', example: '15 km in 1:02' },
  { name: 'Tennis', example: '6:4, 7:5' },
  { name: 'Schwingen', example: '4 Siege, 54.75 Punkte' },
  { name: 'Leichtathletik', example: 'Weitsprung 5.84 m' },
  { name: 'Turnen', example: 'Sektionswettkampf, Note 9.35' },
  { name: 'Klettern', example: 'Route 6b durchgestiegen' },
  { name: 'Unihockey', example: 'Turnier, 2. Rang' },
  { name: 'Fussball', example: 'Grümpelturnier, 2. Rang' },
  { name: 'Handball' },
  { name: 'Volleyball' },
  { name: 'Eishockey' },
  { name: 'Basketball' },
  { name: 'Faustball' },
  { name: 'Badminton', example: '21:17, 21:19' },
  { name: 'Tischtennis', example: '3:1 Sätze' },
  { name: 'Triathlon', example: 'Olympische Distanz in 2:41' },
  { name: 'Biken' },
  { name: 'Snowboard' },
  { name: 'Reiten' },
  { name: 'Rudern' },
  { name: 'Golf', example: 'Handicap 18, 91 Schläge' },
  { name: 'Judo' },
  { name: 'Yoga' },
  { name: 'Tanzen' },
]

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^\p{L}\p{N}]/gu, '')

/** «tisch-tennis» und «Tischtennis» sind dieselbe Sportart */
export const sportKey = plain

/** Bekannte Schreibweise, wenn es sie gibt, sonst die eigene mit grossem Anfang */
export function sportName(text: string, own: string[] = []): string {
  const name = text.trim().replace(/\s+/g, ' ').slice(0, SPORT_MAX)
  const known = [...SUGGESTED.map((s) => s.name), ...own].find((s) => plain(s) === plain(name))
  return known ?? name.charAt(0).toUpperCase() + name.slice(1)
}

export const resultExample = (sport: string) => SUGGESTED.find((s) => plain(s.name) === plain(sport))?.example ?? '3. Rang'

/** Sportarten zur Auswahl: meine zuerst (jüngste vorne), dann die Vorschläge */
export function sportChoices(world: World, query: string): { mine: string[]; others: string[]; free: string | null } {
  const mine = [...new Map(ownActivities(world).map((a) => [plain(a.sport), a.sport])).values()]
  const q = plain(query)
  const fits = (name: string) => !q || plain(name).includes(q)
  const others = SUGGESTED.map((s) => s.name).filter((name) => !mine.some((m) => plain(m) === plain(name)))
  const exact = [...mine, ...others].some((name) => plain(name) === q)
  return { mine: mine.filter(fits), others: others.filter(fits), free: q.length >= 2 && !exact ? sportName(query) : null }
}

/** Meine Einträge, jüngste zuerst */
export function ownActivities(world: World): ActivityEntry[] {
  return world.activities.filter((a) => a.user.id === world.me.id)
}

/** Orte, an denen ich diese Sportart zuletzt gemacht habe */
export function recentPlaces(world: World, sport: string, max = 3): string[] {
  const places = ownActivities(world).flatMap((a) => (a.place && plain(a.sport) === plain(sport) ? [a.place] : []))
  return [...new Set(places)].slice(0, max)
}

export interface SportYear {
  sport: string
  trainings: number
  competitions: number
}

/** Einträge einer Person im Kalenderjahr, nach Sportart, häufigste zuerst */
export function sportYear(world: World, userId: string, year: number): SportYear[] {
  const rows = new Map<string, SportYear>()
  for (const a of world.activities) {
    if (a.user.id !== userId || a.day.getFullYear() !== year) continue
    const row = rows.get(plain(a.sport)) ?? { sport: a.sport, trainings: 0, competitions: 0 }
    if (a.kind === 'training') row.trainings += 1
    else row.competitions += 1
    rows.set(plain(a.sport), row)
  }
  return [...rows.values()].sort((a, b) => b.trainings + b.competitions - a.trainings - a.competitions || a.sport.localeCompare(b.sport, 'de'))
}

/** Mindestens etwas zum Zeigen: Foto, Satz oder Resultat */
export const hasContent = (a: Pick<Activity, 'photo' | 'note' | 'result'>) => Boolean(a.photo || a.note?.trim() || a.result?.trim())
