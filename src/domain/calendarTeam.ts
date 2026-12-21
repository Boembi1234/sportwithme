import { normalize } from './ics'

export interface CalendarTeam {
  /** Name, wie er in den Spielen steht, z. B. "Tigers Langnau" oder "UHC Uster II" */
  teamName: string
  /** Verein ohne Teamzusatz, z. B. "UHC Uster" */
  club: string
  /** Zusatz innerhalb des Vereins, z. B. "II" */
  label?: string
  /** Liga auf Deutsch, z. B. "L-UPL Männer" */
  league: string
}

const SIDES = /\s+(?:-|–|—|vs\.?|gegen)\s+/i

const WORDS: Record<string, string> = {
  men: 'Männer',
  women: 'Frauen',
  ladies: 'Frauen',
  herren: 'Männer',
  damen: 'Frauen',
  juniors: 'Junioren',
  junior: 'Junioren',
}

/** Kalendername, z. B. "swiss unihockey - Tigers Langnau L-UPL Men" */
export function calendarName(text: string): string {
  const m = /^X-WR-CALNAME:(.*)$/m.exec(text.replace(/\r\n?/g, '\n'))
  return m ? m[1].trim() : ''
}

/**
 * Liest Team und Liga aus einem Kalender-Abo. Das eigene Team ist die Seite,
 * die in allen Spielen vorkommt; die Liga steht im Kalendernamen nach dem Team.
 */
export function readCalendarTeam(text: string, events: { summary: string; league?: string; tag?: string }[]): CalendarTeam | null {
  const summaries = events.map((e) => e.summary)
  const count = new Map<string, { name: string; n: number }>()
  for (const summary of summaries) {
    for (const side of summary.split(SIDES).map((s) => s.trim()).filter(Boolean)) {
      const key = normalize(side)
      count.set(key, { name: side, n: (count.get(key)?.n ?? 0) + 1 })
    }
  }
  const best = [...count.values()].sort((a, b) => b.n - a.n)[0]
  // Mit nur einem Spiel ist offen, welche Seite das eigene Team ist; der Kalendername entscheidet
  const name = calendarName(text).replace(/^swiss unihockey\s*-\s*/i, '')
  const candidates = [...count.values()].filter((c) => c.n === best?.n)
  const team = candidates.find((c) => normalize(name).includes(normalize(c.name))) ?? (candidates.length === 1 ? best : undefined)
  if (!team) return null

  const rest = normalize(name).startsWith(normalize(team.name)) ? name.slice(team.name.length).trim() : ''
  const league = rest
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => WORDS[word.toLowerCase()] ?? word)
    .join(' ')

  // Zusatz am Ende: römische Zahl oder Ziffer, z. B. "UHC Uster II"
  const m = /^(.*\S)\s+((?:I{1,3}|IV|V|VI{0,3})|\d)$/.exec(team.name)
  return {
    teamName: team.name,
    club: m ? m[1] : team.name,
    label: m ? m[2] : undefined,
    league: events[0]?.league || league || events[0]?.tag || 'Unbekannte Liga',
  }
}
