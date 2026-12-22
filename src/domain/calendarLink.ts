/**
 * Kalender-Abos von Verbänden. Browser dürfen diese Server nicht direkt
 * abfragen, deshalb reicht die eigene Seite die Anfrage weiter (Netlify,
 * im Entwicklungsserver Vite). Erlaubt sind nur bekannte Anbieter, damit
 * die Weiterleitung kein offener Proxy wird.
 */
const PROVIDERS = [
  {
    // Neue App «Swiss Unihockey»: «Spiele», Kalender-Symbol, «Andere(s) / manuell»
    name: 'swiss unihockey',
    match: /^https:\/\/api-hub\.swissunihockey\.ch\/api\/ExternalCalendarAPI\/(.+)$/i,
    proxy: '/kalender/swissunihockey-hub/',
  },
  {
    name: 'swiss unihockey',
    match: /^https:\/\/swissunihockey-api\.azurewebsites\.net\/api\/ExternalCalendarAPI\/(.+)$/i,
    proxy: '/kalender/swissunihockey/',
  },
  {
    // Fussballverband Region Zürich (Matchcenter von football.ch)
    name: 'FVRZ',
    match: /^https:\/\/matchcenter\.fvrz\.ch\/portaldata\/1\/nisrd\/WebService\/verein\/calendar\.asmx\/(Team\?.+)$/i,
    proxy: '/kalender/fvrz/',
  },
  {
    // Swiss Ice Hockey, «Abo-Link kopieren» im Spielplan eines Teams
    name: 'Swiss Ice Hockey',
    match: /^https:\/\/(?:www\.)?sihf\.ch\/umbraco\/GameCenter\/Team\/(ExportSchedule\?.+)$/i,
    proxy: '/kalender/sihf/',
  },
  {
    // Swiss Volley (VolleyManager), Link «… im Kalender speichern (ICS)»
    name: 'Swiss Volley',
    match: /^https:\/\/volleymanager\.volleyball\.ch\/iCal\/schedule\/([0-9a-z]+)$/i,
    proxy: '/kalender/volleyball/',
  },
  {
    // Swiss Basketball (basketplan.ch), Teamseite, Symbol «ICAL». Ohne Saison
    // liefert basketplan immer die laufende, so bleibt das Abo über den Sommer gültig.
    name: 'Swiss Basketball',
    match: /^https:\/\/(?:www\.)?basketplan\.ch\/exportTeamGamesICAL\.do\?teamId=(\d+)(?:&(?:amp;)?seasonId=\d+)?$/i,
    proxy: '/kalender/basketplan?teamId=',
  },
]

/** Sportarten, bei denen man den Kalender als Link einfügen kann */
export const LINK_SPORTS = ['unihockey', 'fussball', 'eishockey', 'volleyball', 'basketball'] as const

/** Normalisiert einen eingefügten Link: webcal wird https, Leerzeichen fallen weg */
export function normalizeCalendarLink(link: string): string {
  return link.trim().replace(/^webcals?:\/\//i, 'https://').replace(/^http:\/\//i, 'https://')
}

/** Adresse, unter der die App den Kalender abholt, oder `null` für unbekannte Anbieter */
export function calendarFetchPath(link: string): { provider: string; path: string } | null {
  const url = normalizeCalendarLink(link)
  for (const provider of PROVIDERS) {
    const m = provider.match.exec(url)
    if (m) return { provider: provider.name, path: provider.proxy + m[1] }
  }
  return null
}

/** Meldet einen Grund, den die App so anzeigen kann */
export class CalendarError extends Error {}

/** Kalender ohne Termine: erreichbar, aber gerade leer */
export const isEmptyCalendar = (text: string) => !text.includes('BEGIN:VEVENT')

/** Holt den Kalender; `site` ist die eigene Seite, wenn der Server fragt */
export async function loadCalendar(link: string, site = ''): Promise<string> {
  const target = calendarFetchPath(link)
  if (!target) throw new CalendarError('Diesen Kalender-Anbieter kennt Sportwithme noch nicht. Lade die Datei herunter und wähle sie hier aus.')
  const response = await fetch(site + target.path, { signal: AbortSignal.timeout(20_000) })
  const text = await response.text()
  if (!response.ok || !text.includes('BEGIN:VCALENDAR')) throw new CalendarError('Der Kalender liess sich nicht abrufen. Stimmt der Link?')
  return text
}

export async function fetchCalendar(link: string): Promise<string> {
  const text = await loadCalendar(link)
  if (isEmptyCalendar(text))
    throw new CalendarError('Der Kalender ist erreichbar, enthält aber gerade keine Spiele, etwa in der Winterpause. Leg das Team von Hand an oder versuch es wieder, sobald der Spielplan steht.')
  return text
}
