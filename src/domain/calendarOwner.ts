/** Ein Termin aus einem Kalender, soweit er sich mit erfassten Spielen vergleichen lässt */
export interface CalendarGame {
  /** Kennung des Termins im Kalender */
  uid?: string
  start: Date
  /** Halle, falls der Ort einer bekannten Halle zugeordnet ist */
  venueId?: string | null
}

/** Ein erfasstes Spiel */
export interface KnownGame {
  externalId?: string
  start: Date
  venueId: string
  homeTeamId: string
  awayTeamId: string
}

export interface CalendarOwner {
  teamId: string
  /** So viele Termine des Kalenders stehen schon im Spielplan dieses Teams */
  shared: number
  /** Woran das Team erkannt wurde: am selben Kalender-Link oder an denselben Spielen */
  by: 'link' | 'games'
}

/**
 * Findet das Team, dem ein Kalender schon gehört, damit niemand dasselbe Team
 * ein zweites Mal anlegt. Erkannt wird es am selben Kalender-Link oder daran,
 * dass die meisten Termine schon in seinem Spielplan stehen: gleiche Kennung,
 * sonst gleiche Zeit in derselben Halle.
 *
 * Ein Gegner teilt nur ein oder zwei Spiele mit dem Kalender. Darum zählt ein
 * Team erst, wenn es in mindestens drei Terminen und in sechs von zehn
 * vorkommt, und zwar öfter als jedes andere.
 */
export function calendarOwner(
  events: CalendarGame[],
  games: KnownGame[],
  teams: { id: string; calendarUrl?: string }[] = [],
  link = '',
): CalendarOwner | null {
  const url = link.trim()
  const sameLink = url ? teams.find((t) => t.calendarUrl === url) : undefined
  if (sameLink) return { teamId: sameLink.id, shared: events.length, by: 'link' }

  const byUid = new Map(games.flatMap((g) => (g.externalId ? [[g.externalId, g] as const] : [])))
  const at = (start: Date, venueId: string) => `${start.getTime()}:${venueId}`
  const byPlace = new Map(games.map((g) => [at(g.start, g.venueId), g] as const))

  const count = new Map<string, number>()
  for (const event of events) {
    const game = (event.uid && byUid.get(event.uid)) || (event.venueId ? byPlace.get(at(event.start, event.venueId)) : undefined)
    if (!game) continue
    for (const id of new Set([game.homeTeamId, game.awayTeamId])) count.set(id, (count.get(id) ?? 0) + 1)
  }
  const [best, second] = [...count.entries()].sort((a, b) => b[1] - a[1])
  if (!best) return null
  const needed = Math.max(3, Math.ceil(events.length * 0.6))
  if (best[1] < needed || (second && second[1] === best[1])) return null
  return { teamId: best[0], shared: best[1], by: 'games' }
}
