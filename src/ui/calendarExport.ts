import { ROLE_LABEL, type CalendarEntry } from '../domain/calendar'
import { toIcs, type IcsEvent } from '../domain/icsExport'
import { OPEN_PLACE, placeLabel } from '../domain/place'
import { leagueLabel } from './MatchCard'

/** Ein Spiel dauert im Kalender zwei Stunden */
const LENGTH_MS = 2 * 3_600_000

export function entryEvent({ info, role }: CalendarEntry): IcsEvent {
  const what = role === 'play' ? 'Ich spiele' : 'Ich schaue zu'
  return {
    uid: `${info.match.id}@sportwithme`,
    start: info.start,
    end: new Date(info.start.getTime() + LENGTH_MS),
    title: `${what}: ${info.home.name} gegen ${info.away.name}`,
    location: info.venue.name === OPEN_PLACE ? undefined : placeLabel(info.venue),
    description: `${leagueLabel(info)}. ${ROLE_LABEL[role].now}.`,
    url: `${window.location.origin}/spiel/${encodeURIComponent(info.match.id)}`,
  }
}

/**
 * Termine als .ics-Datei an das Telefon geben. iOS und Android öffnen sie mit
 * dem Kalender; dort tippt man «Hinzufügen». Ein Abo, das sich selbst
 * nachführt, ist das nicht.
 */
export function saveToCalendar(entries: CalendarEntry[], name = 'sportwithme'): void {
  const text = toIcs(entries.map(entryEvent), new Date())
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.ics`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
