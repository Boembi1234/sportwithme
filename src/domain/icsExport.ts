/** Ein Termin für den Kalender des Telefons */
export interface IcsEvent {
  uid: string
  start: Date
  end: Date
  title: string
  location?: string
  description?: string
  url?: string
}

/** Text nach RFC 5545 maskieren: Backslash, Komma, Strichpunkt, Zeilenumbruch */
export function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Zeitpunkt in UTC: 20261219T183000Z */
export function icsTime(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** Lange Zeilen falten: höchstens 75 Bytes, Fortsetzung mit einem Leerzeichen */
export function foldLine(line: string): string {
  const bytes = (s: string) => new TextEncoder().encode(s).length
  const parts: string[] = []
  let current = ''
  for (const char of line) {
    const limit = parts.length === 0 ? 75 : 74
    if (bytes(current + char) > limit) {
      parts.push(current)
      current = char
    } else current += char
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/** Kalenderdatei mit allen Terminen; Zeilen mit CRLF, wie es der Standard will */
export function toIcs(events: IcsEvent[], stamp: Date, feed = false): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sportwithme//Spiele//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Sportwithme']
  // Abo: Kalender-Apps fragen höchstens so oft nach, wie hier steht
  if (feed) lines.push('REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H')
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${icsTime(stamp)}`,
      `DTSTART:${icsTime(e.start)}`,
      `DTEND:${icsTime(e.end)}`,
      `SUMMARY:${escapeIcs(e.title)}`,
    )
    if (e.location) lines.push(`LOCATION:${escapeIcs(e.location)}`)
    if (e.description) lines.push(`DESCRIPTION:${escapeIcs(e.description)}`)
    if (e.url) lines.push(`URL:${e.url}`)
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
