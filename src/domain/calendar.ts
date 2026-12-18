import { addDays, startOfDay, startOfWeek } from './dates'
import { isOver } from './reports'
import type { MatchInfo, World } from './world'

/** Meine Rolle an einem Spiel: ich spiele oder ich schaue zu */
export type CalendarRole = 'play' | 'watch'

export const ROLE_LABEL: Record<CalendarRole, { now: string; past: string; filter: string }> = {
  play: { now: 'Du spielst', past: 'Gespielt', filter: 'Ich spiele' },
  watch: { now: 'Du schaust zu', past: 'Zugeschaut', filter: 'Ich schaue zu' },
}

export interface CalendarEntry {
  info: MatchInfo
  role: CalendarRole
  /** Schon vorbei (drei Stunden nach Anpfiff) */
  past: boolean
  /** Mein Team in diesem Spiel, falls ich spiele; für das Resultat aus meiner Sicht */
  teamId?: string | null
  /** Eingeladen, geantwortet «Vielleicht»: steht im Kalender, aber offen */
  maybe?: boolean
}

/**
 * Spielt mein Team oder habe ich «Ich spiele» gesagt, spiele ich. Sonst schaue
 * ich zu, wenn ich zugesagt oder eingecheckt habe. Spielen geht vor.
 */
export function calendarRole(i: Pick<MatchInfo, 'ownMatch' | 'iPlay' | 'iGo' | 'iCheckedIn'>): CalendarRole | null {
  if (i.ownMatch || i.iPlay) return 'play'
  if (i.iGo || i.iCheckedIn) return 'watch'
  return null
}

/** Alle Spiele, bei denen ich spiele oder zuschaue, früheste zuerst */
export function calendarEntries(world: World, at: Date): CalendarEntry[] {
  return world.matches
    .flatMap((info) => {
      const role = calendarRole(info)
      if (!role) {
        // «Vielleicht» auf eine Einladung: als offener Termin zum Zuschauen
        const maybe = world.plans.some((p) => p.info.match.id === info.match.id && p.mine === 'maybe')
        return maybe ? [{ info, role: 'watch' as const, past: isOver(info, at), teamId: null, maybe: true }] : []
      }
      const away = world.me.teamIds.includes(info.away.id) && !world.me.teamIds.includes(info.home.id)
      const teamId = role === 'play' ? (info.myReport?.team.id ?? (away ? info.away.id : info.home.id)) : null
      return [{ info, role, past: isOver(info, at), teamId }]
    })
    .sort((a, b) => a.info.start.getTime() - b.info.start.getTime())
}

/** Kommende Einträge, für Home und den Export */
export function upcomingEntries(world: World, at: Date): CalendarEntry[] {
  return calendarEntries(world, at).filter((e) => !e.past)
}

/** Raster eines Monats: ganze Wochen ab Montag, so viele wie nötig (4 bis 6) */
export function monthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const start = startOfWeek(first)
  const days: Date[] = []
  for (let d = start; d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(startOfDay(d))
  return days
}

/** Erster Tag des Monats, `delta` Monate weiter */
export function shiftMonth(month: Date, delta: number): Date {
  return new Date(month.getFullYear(), month.getMonth() + delta, 1)
}

const monthYear = new Intl.DateTimeFormat('de-CH', { month: 'long', year: 'numeric' })

/** «Dezember 2026» */
export function monthTitle(month: Date): string {
  return monthYear.format(month)
}
