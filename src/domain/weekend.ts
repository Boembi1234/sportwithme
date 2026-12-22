import { teamResults } from './teamResults'
import { addDays, startOfDay } from './dates'
import { outcome } from './reports'
import type { World } from './world'

export interface Weekend {
  games: number
  wins: number
  watched: number
  /** «Jonas mit Hattrick» */
  star?: string
}

/**
 * Rückblick aufs letzte Wochenende (Freitag bis Sonntag), gezeigt von Montag
 * bis Mittwoch. `null`, wenn ausserhalb oder die Crew nichts gemacht hat.
 */
export function crewWeekend(world: World, at: Date): Weekend | null {
  const dow = at.getDay()
  if (dow < 1 || dow > 3) return null
  const monday = addDays(startOfDay(at), 1 - dow)
  const friday = addDays(monday, -3)
  const inWeekend = (d: Date) => d >= friday && d < monday
  const quiet = teamResults(world, at).filter((r) => inWeekend(r.info.start))
  const played = world.matches.filter((m) => inWeekend(m.start) && m.reports.length > 0)
  const wins = played.filter((m) => m.reports.some((r) => outcome(m, r.team.id) === 'win')).length + quiet.filter((r) => r.outcome === 'win').length
  const watched = world.matches.filter((m) => inWeekend(m.start)).reduce((n, m) => n + m.friendsCheckedIn.length + (m.iCheckedIn ? 1 : 0), 0)
  const best = played
    .flatMap((m) => m.reports)
    .map((r) => ({ user: r.user, goals: r.stats.goals ?? 0 }))
    .sort((a, b) => b.goals - a.goals)[0]
  if (played.length + quiet.length + watched === 0) return null
  const name = best ? (best.user.id === world.me.id ? 'du' : best.user.name.split(' ')[0]) : ''
  const star = best && best.goals >= 3 ? `${name} mit Hattrick` : best && best.goals >= 2 ? `${name} mit ${best.goals} Toren` : undefined
  return { games: played.length + quiet.length, wins, watched, star }
}
