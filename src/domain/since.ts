import { ownActivities } from './activities'
import type { World } from './world'

const KEY = 'sportwithme:last-visit'

interface Snapshot {
  at: string
  /** Applaus auf eigenen Beiträgen zum Zeitpunkt des Besuchs */
  applause: number
}

/** Applaus hat keine Zeit; deshalb zählt die App die Summe und vergleicht */
function myApplause(world: World): number {
  return world.matches.reduce((sum, m) => sum + (m.myReport || m.iCheckedIn ? m.applause - (m.applaudedByMe ? 1 : 0) : 0), 0) + ownActivities(world).reduce((sum, a) => sum + a.applause - (a.applaudedByMe ? 1 : 0), 0)
}

export function readVisit(): Snapshot | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Snapshot | null
    return value && typeof value.at === 'string' ? value : null
  } catch {
    return null
  }
}

export function writeVisit(world: World, at: Date) {
  localStorage.setItem(KEY, JSON.stringify({ at: at.toISOString(), applause: myApplause(world) } satisfies Snapshot))
}

export interface SinceLast {
  since: Date
  applause: number
  comments: number
  results: number
  /** Neue Einträge («Training oder Wettkampf») von anderen */
  activities: number
}

/** Was seit dem letzten Besuch dazukam: Applaus, Kommentare, Resultate der Crew */
export function sinceLast(world: World, previous: Snapshot | null): SinceLast | null {
  if (!previous) return null
  const since = new Date(previous.at)
  const applause = Math.max(0, myApplause(world) - previous.applause)
  const comments = [...world.matches.filter((m) => m.myReport || m.iCheckedIn), ...ownActivities(world)]
    .flatMap((m) => m.comments)
    .filter((c) => c.user.id !== world.me.id && c.at > since).length
  const results = world.matches.flatMap((m) => m.reports).filter((r) => r.user.id !== world.me.id && r.at > since).length
  const activities = world.activities.filter((a) => a.user.id !== world.me.id && a.at > since).length
  return applause + comments + results + activities > 0 ? { since, applause, comments, results, activities } : null
}
