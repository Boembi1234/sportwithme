import { sportVerb } from './contests'
import { addDays, dayKey, diffDays, formatDateShort, formatTime, startOfDay } from './dates'
import { friendGames, friendLine } from './friendGames'
import { SPORT_LABEL, type User } from './types'
import type { CheerEntry, ContestEntry, MatchInfo, World } from './world'

/** Ein kommender Einsatz: ein Spiel oder ein angekündigter Wettkampf */
export interface Start {
  key: string
  /** Beginn; ohne Startzeit der Morgen des Tages */
  at: Date
  timed: boolean
  sport: string
  /** «Luca schwingt», «Tim und Nina spielen» */
  title: string
  /** Name des Wettkampfs oder die Paarung */
  what: string
  /** Wer antritt, ohne mich */
  people: User[]
  watching: User[]
  match?: MatchInfo
  contest?: ContestEntry
}

/** Beginn eines Wettkampfs; ohne Zeit zählt er ab dem Morgen */
export function contestStart({ day, start }: Pick<ContestEntry, 'day' | 'start'>): Date {
  const [h, m] = (start ?? '06:00').split(':').map(Number)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)
}

const first = (user: User) => user.name.split(' ')[0]

export function contestToStart(contest: ContestEntry, me = false): Start {
  return {
    key: `c:${contest.id}`,
    at: contestStart(contest),
    timed: Boolean(contest.start),
    sport: contest.sport,
    title: `${me ? 'Du' : first(contest.user)} ${sportVerb(contest.sport, me)}`,
    what: contest.event,
    people: me ? [] : [contest.user],
    watching: [],
    contest,
  }
}

/** Die nächsten Einsätze meiner Freunde, Spiele und Wettkämpfe gemischt, egal wie weit weg */
export function friendStarts(world: World, at: Date, include: (user: User) => boolean = () => true): Start[] {
  const today = dayKey(at)
  const games = friendGames(world, at, include).map(
    (game): Start => ({
      key: `m:${game.info.match.id}`,
      at: game.info.start,
      timed: true,
      sport: SPORT_LABEL[game.info.sport],
      title: friendLine(game),
      what: `${game.info.home.name} gegen ${game.info.away.name}`,
      people: game.playing,
      watching: game.watching,
      match: game.info,
    }),
  )
  // Ein Wettkampf dauert oft den ganzen Tag: Er bleibt bis Mitternacht stehen
  const contests = world.announced.filter((c) => c.user.id !== world.me.id && include(c.user) && dayKey(c.day) >= today).map((c) => contestToStart(c))
  return [...games, ...contests].sort((a, b) => a.at.getTime() - b.at.getTime())
}

/** «Heute, 13:00», «Morgen», «Sa, 19. Dez., 09:30» */
export function startWhen({ at, timed }: Pick<Start, 'at' | 'timed'>, today: Date): string {
  const days = diffDays(at, today)
  const day = days === 0 ? 'Heute' : days === 1 ? 'Morgen' : formatDateShort(at)
  return timed ? `${day}, ${formatTime(at)}` : day
}

/** Dasselbe mitten im Satz: «heute, 13:00» */
export function startWhenInline(start: Pick<Start, 'at' | 'timed'>, today: Date): string {
  return startWhen(start, today).replace(/^(Heute|Morgen)/, (word) => word.toLowerCase())
}

/** Wer die Personen dieses Einsatzes anfeuert, jede Person einmal */
export function startCheers({ match, contest, people }: Pick<Start, 'match' | 'contest' | 'people'>): CheerEntry[] {
  if (contest) return contest.cheers
  const all = people.flatMap((u) => match?.cheers.get(u.id) ?? [])
  return all.filter((c, i) => !c.user || all.findIndex((o) => o.user?.id === c.user!.id) === i)
}

/** Mein Anfeuern: für alle, die antreten */
export function myCheer(start: Pick<Start, 'match' | 'contest' | 'people'>, meId: string): CheerEntry | null {
  if (start.contest) return start.contest.cheers.find((c) => c.user?.id === meId) ?? null
  const mine = start.people.map((u) => start.match?.cheers.get(u.id)?.find((c) => c.user?.id === meId))
  return mine.length > 0 && mine.every(Boolean) ? mine[0]! : null
}

/** Mein nächster Einsatz in den kommenden Tagen, für den schon jemand anfeuert */
export function myFanblock(world: World, at: Date, days = 3): { start: Start; cheers: CheerEntry[] } | null {
  const end = addDays(startOfDay(at), days + 1)
  const games = world.matches
    .filter((i) => (i.ownMatch || i.iPlay) && !i.result && i.start > addHours(at, -2) && i.start < end)
    .map((info): Start => ({ key: `m:${info.match.id}`, at: info.start, timed: true, sport: SPORT_LABEL[info.sport], title: 'Du spielst', what: `${info.home.name} gegen ${info.away.name}`, people: [], watching: [], match: info }))
  const contests = world.announced.filter((c) => c.user.id === world.me.id && dayKey(c.day) >= dayKey(at) && c.day < end).map((c) => contestToStart(c, true))
  const all = [...games, ...contests].sort((a, b) => a.at.getTime() - b.at.getTime()).map((start) => ({ start, cheers: start.contest ? start.contest.cheers : (start.match?.cheers.get(world.me.id) ?? []) }))
  return all.find((s) => s.cheers.length > 0) ?? null
}

const addHours = (d: Date, h: number) => new Date(d.getTime() + h * 3_600_000)

/** Mein Wettkampf, von dem das Resultat noch fehlt: ab vier Stunden nach dem Start, bis zwei Wochen danach */
export function openContest(world: World, at: Date): ContestEntry | null {
  const since = addDays(startOfDay(at), -14)
  const due = (c: ContestEntry) => (c.start ? addHours(contestStart(c), 4) : addHours(startOfDay(c.day), 17))
  return world.announced.filter((c) => c.user.id === world.me.id && c.day >= since && due(c) <= at).at(-1) ?? null
}

/** Ein Spiel als Einsatz der Leute, die ich kenne und die spielen; auch wenn es schon läuft */
export function matchToStart(world: World, info: MatchInfo, include: (user: User) => boolean = () => true): Start | null {
  const people = [...info.playing, ...info.friendsPlaying].filter((u, i, all) => u.id !== world.me.id && include(u) && all.findIndex((v) => v.id === u.id) === i)
  if (people.length === 0) return null
  return {
    key: `m:${info.match.id}`,
    at: info.start,
    timed: true,
    sport: SPORT_LABEL[info.sport],
    title: friendLine({ info, playing: people, watching: [] }),
    what: `${info.home.name} gegen ${info.away.name}`,
    people,
    watching: [],
    match: info,
  }
}
