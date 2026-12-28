import { addDays, dayKey } from './dates'
import { SPORT_LABEL } from './types'
import type { ContestEntry, World } from './world'

/** Grenzen wie in der Datenbank (supabase/contests.sql) */
export const SPORT_MAX = 40
export const RESULT_MAX = 60
export const NOTE_MAX = 140
export const EVENT_MAX = 60

/**
 * Vorschläge für den eigenen Wettkampf: Rand- und Einzelsportarten. Die
 * Teamsportarten der App fehlen hier, sie gehen über «Spiel posten». Eine
 * Sportart ist freier Text; `example` steht im leeren Resultatfeld.
 */
const SUGGESTED: { name: string; example?: string }[] = [
  { name: 'Schwingen', example: '3. Rang, 56.25 Punkte' },
  { name: 'Leichtathletik', example: 'Weitsprung 5.84 m, 3. Rang' },
  { name: 'Turnen', example: 'Note 9.35, 2. Rang' },
  { name: 'Faustball', example: 'Turnier, 2. Rang' },
  { name: 'Korbball', example: 'Turnier, 2. Rang' },
  { name: 'Hornussen', example: '2. Rang, 0 Nummern' },
  { name: 'Tennis', example: 'Sieg 6:4, 7:5' },
  { name: 'Tischtennis', example: '3 Siege, 1 Niederlage' },
  { name: 'Badminton', example: 'Sieg 21:17, 21:19' },
  { name: 'Curling', example: '7:4 gewonnen' },
  { name: 'Schiessen', example: '94 Punkte, Kranz' },
  { name: 'Judo', example: '3 Kämpfe, 2 Siege' },
  { name: 'Ringen', example: 'Sieg nach Punkten' },
  { name: 'Karate' },
  { name: 'Boxen', example: 'Sieg nach Punkten' },
  { name: 'Fechten' },
  { name: 'Klettern', example: 'Final, 5. Rang' },
  { name: 'Orientierungslauf', example: '4. Rang, 42:10' },
  { name: 'Schwimmen', example: '100 m Freistil in 58.4' },
  { name: 'Skirennen', example: 'Riesenslalom, 12. Rang' },
  { name: 'Rugby', example: '24:17 gewonnen' },
  { name: 'Landhockey', example: '3:1 gewonnen' },
  { name: 'Inlinehockey', example: '6:4 gewonnen' },
  { name: 'Rollhockey', example: '5:3 gewonnen' },
  { name: 'Wasserball', example: '9:7 gewonnen' },
  { name: 'American Football', example: '21:14 gewonnen' },
  { name: 'Rudern' },
  { name: 'Reiten', example: 'Springen, 0 Fehler' },
  { name: 'Squash', example: '3:1 gewonnen' },
  { name: 'Padel', example: 'Sieg 6:3, 6:4' },
  { name: 'Darts', example: '4:2 gewonnen' },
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
  const known = [...SUGGESTED.map((s) => s.name), ...Object.values(SPORT_LABEL), ...own].find((s) => plain(s) === plain(name))
  return known ?? name.charAt(0).toUpperCase() + name.slice(1)
}

export const resultExample = (sport: string) => SUGGESTED.find((s) => plain(s.name) === plain(sport))?.example ?? '3. Rang'

/** Sportarten zur Auswahl: meine zuerst (jüngste vorne), dann die Vorschläge */
export function sportChoices(world: World, query: string): { mine: string[]; others: string[]; free: string | null } {
  const mine = [...new Map(ownContests(world).map((a) => [plain(a.sport), a.sport])).values()]
  const q = plain(query)
  const fits = (name: string) => !q || plain(name).includes(q)
  const others = SUGGESTED.map((s) => s.name).filter((name) => !mine.some((m) => plain(m) === plain(name)))
  const exact = [...mine, ...others].some((name) => plain(name) === q)
  return { mine: mine.filter(fits), others: others.filter(fits), free: q.length >= 2 && !exact ? sportName(query) : null }
}

/** Meine Wettkämpfe, jüngste zuerst */
export function ownContests(world: World): ContestEntry[] {
  return world.contests.filter((a) => a.user.id === world.me.id)
}

/** Derselbe Wettkampf: gleiche Sportart, gleicher Tag, gleicher Name */
const sameEvent = (a: ContestEntry, b: ContestEntry) => plain(a.sport) === plain(b.sport) && dayKey(a.day) === dayKey(b.day) && plain(a.event) === plain(b.event)

/** Wer sonst noch ein Resultat von diesem Wettkampf gepostet hat, je Person das neuste */
export function alsoThere(world: World, contest: ContestEntry): ContestEntry[] {
  const others = world.contests.filter((c) => c.user.id !== contest.user.id && sameEvent(c, contest))
  return others.filter((c, i) => others.findIndex((o) => o.user.id === c.user.id) === i)
}

/** Wettkämpfe, von denen andere in den letzten drei Wochen gepostet haben: antippen statt abtippen */
export function recentEvents(world: World, sport: string, today: Date, max = 3): ContestEntry[] {
  const mine = ownContests(world)
  const since = addDays(today, -21)
  const found = world.contests.filter((c) => c.user.id !== world.me.id && c.day >= since && plain(c.sport) === plain(sport) && !mine.some((m) => sameEvent(m, c)))
  return found.filter((c, i) => found.findIndex((o) => sameEvent(o, c)) === i).slice(0, max)
}

/** Wettkämpfe, die andere schon angekündigt haben: antippen statt abtippen */
export function upcomingEvents(world: World, sport: string, today: Date, max = 3): ContestEntry[] {
  const mine = world.announced.filter((c) => c.user.id === world.me.id)
  const found = world.announced.filter((c) => c.user.id !== world.me.id && dayKey(c.day) >= dayKey(today) && plain(c.sport) === plain(sport) && !mine.some((m) => sameEvent(m, c)))
  return found.filter((c, i) => found.findIndex((o) => sameEvent(o, c)) === i).slice(0, max)
}

/** Ein Eintrag, mit Resultat oder angekündigt */
export function contestById(world: World, id: string): ContestEntry | null {
  return world.contests.find((c) => c.id === id) ?? world.announced.find((c) => c.id === id) ?? null
}

const VERBS: [RegExp, string, string][] = [
  [/schwing/, 'schwingt', 'schwingst'],
  [/turn/, 'turnt', 'turnst'],
  [/kletter|boulder/, 'klettert', 'kletterst'],
  [/schwimm/, 'schwimmt', 'schwimmst'],
  [/hornuss/, 'hornusst', 'hornusst'],
  [/ringen/, 'ringt', 'ringst'],
  [/box/, 'boxt', 'boxst'],
  [/ruder/, 'rudert', 'ruderst'],
  [/reit/, 'reitet', 'reitest'],
  [/schiess/, 'schiesst', 'schiesst'],
  [/ball|hockey|tennis|badminton|squash|padel|darts|rugby|curling|schach|jass/, 'spielt', 'spielst'],
]

/** «schwingt», «spielt», sonst «startet»; mit `me` in der Du-Form */
export function sportVerb(sport: string, me = false): string {
  const verb = VERBS.find(([hint]) => hint.test(plain(sport)))
  return verb ? verb[me ? 2 : 1] : me ? 'startest' : 'startet'
}

/** Anzahl Wettkämpfe einer Person im Kalenderjahr, nach Sportart, häufigste zuerst */
export function sportYear(world: World, userId: string, year: number): { sport: string; count: number }[] {
  const rows = new Map<string, { sport: string; count: number }>()
  for (const c of world.contests) {
    if (c.user.id !== userId || c.day.getFullYear() !== year) continue
    const row = rows.get(plain(c.sport)) ?? { sport: c.sport, count: 0 }
    row.count += 1
    rows.set(plain(c.sport), row)
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || a.sport.localeCompare(b.sport, 'de'))
}
