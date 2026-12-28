import { sportVerb } from './contests'
import { SPORT_LABEL, type Sport } from './types'

/** Was sich einzeln abstellen lässt; Namen wie in supabase/push.sql */
export const PUSH_TOPICS = ['start', 'cheer', 'ask', 'result', 'request'] as const
export type PushTopic = (typeof PUSH_TOPICS)[number]

export type PushKind = 'start' | 'result' | 'cheer' | 'comment' | 'friend' | 'friends' | 'invite' | 'team' | 'ask' | 'hello'

/** Ein Anlass aus der Datenbank (private.push_data) */
export interface PushItem {
  /** «m:…» Spiel, «c:…» Wettkampf, «t:…» Team */
  ref?: string
  /** Voller Name der Person, um die es geht */
  who?: string
  what?: string
  sport?: string
  at?: string
  timed?: boolean
  body?: string
  /** Resultat eines Wettkampfs, z. B. «2. Rang» */
  result?: string
  /** Resultat eines Spiels, z. B. «5:3» */
  score?: string
}

export interface PushMessage {
  title: string
  body: string
  url: string
}

const ZONE = 'Europe/Zurich'
const day = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: ZONE })
const time = (d: Date) => d.toLocaleTimeString('de-CH', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' })
const first = (item: PushItem) => (item.who ?? '').split(' ')[0] || 'Jemand'
const names = (list: string[]) => {
  const all = [...new Set(list)]
  if (all.length <= 2) return { text: all.join(' und '), many: all.length > 1 }
  if (all.length === 3) return { text: `${all[0]}, ${all[1]} und ${all[2]}`, many: true }
  return { text: `${all[0]}, ${all[1]} und ${all.length - 2} weitere`, many: true }
}
const short = (text: string, max = 120) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

const verb = (sport = '') => sportVerb(SPORT_LABEL[sport as Sport] ?? sport)

function when(item: PushItem, now: Date): string {
  const at = new Date(item.at!)
  const label = day(at) === day(now) ? 'heute' : day(at) === day(new Date(now.getTime() + 86_400_000)) ? 'morgen' : `am ${at.toLocaleDateString('de-CH', { timeZone: ZONE, day: 'numeric', month: 'long' })}`
  return item.timed ? `${label} um ${time(at)}` : label
}

/** Adresse in der App; der Tab danach entscheidet nichts */
export function pushUrl(ref?: string): string {
  if (ref?.startsWith('m:')) return `/spiel/${encodeURIComponent(ref.slice(2))}`
  if (ref?.startsWith('c:')) return `/wettkampf/${encodeURIComponent(ref.slice(2))}`
  return '/'
}

/** Text einer Mitteilung. Mehrere Anlässe derselben Art ergeben eine einzige */
export function pushMessage(kind: PushKind, items: PushItem[], now: Date): PushMessage {
  const [one] = items
  const url = items.every((i) => i.ref === one?.ref) ? pushUrl(one?.ref) : '/'
  const who = names(items.map(first))
  switch (kind) {
    case 'start': {
      const list = [...items].sort((a, b) => a.at!.localeCompare(b.at!))
      if (list.length === 1) return { title: `${first(one)} ${verb(one.sport)} ${when(one, now)}`, body: `${one.what}. Jetzt anfeuern?`, url }
      const same = list.every((i) => i.ref === one.ref)
      if (same) return { title: `${who.text} ${one.ref?.startsWith('m:') ? 'spielen' : 'treten an'}, ${when(one, now)}`, body: `${one.what}. Jetzt anfeuern?`, url }
      const lines = list.slice(0, 3).map((i) => `${first(i)} ${verb(i.sport)} ${when(i, now)}`)
      return { title: `${who.text} ${who.many ? 'treten an' : 'tritt an'}`, body: `${lines.join(', ')}${list.length > 3 ? ` und ${list.length - 3} mehr` : ''}.`, url: '/' }
    }
    case 'cheer': {
      const word = items.find((i) => i.body)
      const line = word ? (items.length > 1 ? `${first(word)}: ${word.body}` : word.body!) : `${one.what}, ${when(one, now)}`
      return { title: `${who.text} ${who.many ? 'feuern' : 'feuert'} dich an`, body: line, url }
    }
    case 'result': {
      if (items.length > 1) return { title: `${who.text} ${who.many ? 'haben' : 'hat'} gepostet`, body: short(items.slice(0, 3).map((i) => `${first(i)}: ${i.result ?? i.score ?? i.what}`).join(', ')), url }
      if (one.result) return { title: `${first(one)}: ${one.result}`, body: one.what!, url }
      return { title: `${first(one)} hat das Spiel gepostet`, body: [one.what, one.score].filter(Boolean).join(' '), url }
    }
    case 'comment':
      if (items.length > 1) return { title: `${items.length} neue Kommentare`, body: short(`${first(items.at(-1)!)}: ${items.at(-1)!.body}`), url }
      return { title: `${first(one)} schreibt`, body: short(one.body!), url }
    case 'ask':
      // Die Antwort steht auf Home: Resultat posten oder «Lief nicht»
      return { title: 'Wie lief es?', body: `${[one.what, one.score].filter(Boolean).join(' ')}. Erzähl es deinen Freunden.`, url: '/' }
    case 'friend':
      return { title: 'Neue Freundschaftsanfrage', body: `${one.who} möchte sehen, wann du antrittst.`, url: '/freunde' }
    case 'friends':
      return { title: `Du und ${first(one)} seid jetzt befreundet`, body: 'Ihr seht jetzt, wann ihr antretet und wie es lief.', url: '/' }
    case 'invite':
      return { title: `${who.text} ${who.many ? 'fragen' : 'fragt'}, ob du mitkommst`, body: `${one.what}, ${when(one, now)}`, url }
    case 'team':
      return { title: `${who.text} ${who.many ? 'holen' : 'holt'} dich ins Team`, body: one.what!, url: '/' }
    case 'hello':
      return { title: 'Mitteilungen sind eingeschaltet', body: 'So meldet sich Sportwithme, wenn jemand antritt oder dich anfeuert.', url: '/' }
  }
}
