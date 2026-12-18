import { leaderboard, mainSport } from './leaderboard'
import { mainStat, playedGames } from './player'
import type { MatchInfo, World } from './world'

/** Platz in einer Liste, in der ich bei Gleichstand vorne stehe */
export function placeAmong(value: number, others: number[]): number {
  return 1 + others.filter((v) => v > value).length
}

/** «Tore» wird zu «Toren», «Punkte» zu «Punkten» */
function dative(label: string): string {
  return /e$/.test(label) ? `${label}n` : label
}

export interface RankMove {
  place: number
  before: number
  of: number
  /** «Toren», «Punkten» oder «Spielen» */
  by: string
}

/**
 * Wo mich dieses Resultat in der Crew-Rangliste hinstellt. Zählt das Spiel in
 * der Hauptsportart, gilt die Liste der Tore (Punkte), sonst die der Spiele.
 */
export function rankMove(world: World, info: MatchInfo, stats: Record<string, number>, at: Date): RankMove | null {
  const main = info.sport === mainSport(world)
  const board = leaderboard(world, main ? 'main' : 'played', at)
  if (board.length < 2) return null
  const counted = playedGames(world, world.me.id).some((g) => g.info.match.id === info.match.id)
  const delta = main ? (stats[mainStat(info.sport).key] ?? 0) : 1
  const mine = board.find((r) => r.user.isMe)?.value ?? 0
  const after = counted ? mine : mine + delta
  const others = board.filter((r) => !r.user.isMe).map((r) => r.value)
  return {
    place: placeAmong(after, others),
    before: placeAmong(after - delta, others),
    of: board.length,
    by: main ? dative(mainStat(info.sport).label) : 'Spielen',
  }
}

/** Satz für die Feier: «Neu auf Platz 2 von 6 unter deinen Freunden, nach Toren» */
export function rankText(move: RankMove): string {
  const where = `Platz ${move.place} von ${move.of} unter deinen Freunden, nach ${move.by}`
  return move.place < move.before ? `Neu auf ${where}` : where
}

/** Wer das Resultat im Feed sieht: «Lena, Jonas und 4 weitere sehen es im Feed» */
export function audienceText(names: string[]): string {
  if (names.length === 0) return 'Noch sieht es niemand. Lade Freunde ein, dann seht ihr eure Spiele gegenseitig.'
  if (names.length === 1) return `${names[0]} sieht es im Feed.`
  if (names.length === 2) return `${names[0]} und ${names[1]} sehen es im Feed.`
  return `${names[0]}, ${names[1]} und ${names.length - 2} ${names.length === 3 ? 'weitere Person' : 'weitere'} sehen es im Feed.`
}
