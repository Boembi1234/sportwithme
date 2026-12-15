/**
 * Kalender-Abos von Verbänden. Browser dürfen diese Server nicht direkt
 * abfragen, deshalb reicht die eigene Seite die Anfrage weiter (Netlify,
 * im Entwicklungsserver Vite). Erlaubt sind nur bekannte Anbieter, damit
 * die Weiterleitung kein offener Proxy wird.
 */
const PROVIDERS = [
  {
    name: 'swiss unihockey',
    match: /^https:\/\/swissunihockey-api\.azurewebsites\.net\/api\/ExternalCalendarAPI\/(.+)$/i,
    proxy: '/kalender/swissunihockey/',
  },
]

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

export async function fetchCalendar(link: string): Promise<string> {
  const target = calendarFetchPath(link)
  if (!target) throw new Error('Diesen Kalender-Anbieter kennt Sportwithme noch nicht. Lade die Datei herunter und wähle sie hier aus.')
  const response = await fetch(target.path)
  const text = await response.text()
  if (!response.ok || !text.includes('BEGIN:VCALENDAR')) throw new Error('Der Kalender liess sich nicht abrufen. Stimmt der Link?')
  return text
}
