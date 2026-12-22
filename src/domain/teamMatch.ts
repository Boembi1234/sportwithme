import { normalize } from './ics'

/** Zusatz am Ende eines Teamnamens: römische Zahl oder Ziffer, z. B. «UHC Uster II» */
const SUFFIX = /^(.*\S)\s+((?:I{1,3}|IV|V|VI{0,3})|\d)$/
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

const toNumber = (suffix: string) => (/^\d$/.test(suffix) ? Number(suffix) : ROMAN.indexOf(suffix))

/** «UHC Uster II» wird zu Verein «UHC Uster» und Zusatz «II» */
export function splitTeamName(name: string): { club: string; suffix?: string } {
  const m = SUFFIX.exec(name.trim())
  return m ? { club: m[1], suffix: m[2] } : { club: name.trim() }
}

/** Nummer eines Teams aus seiner Bezeichnung: «II», «Herren 2» und «2. Mannschaft» sind 2 */
function labelNumber(label: string): number | undefined {
  const m = /(?:^|\s)(I{1,3}|IV|V|VI{1,3}|\d)$/.exec(label) ?? /^(\d)\./.exec(label)
  return m ? toNumber(m[1]) : undefined
}

interface NamedTeam {
  name: string
  label?: string
  opponent?: boolean
}

/**
 * Findet das Team zu einem Namen aus einem Spielplan. Dasselbe Team steht je
 * nach Herkunft als «UHC Uster II» oder als «UHC Uster» mit Bezeichnung «II»
 * in der Liste; ohne Zusatz ist die erste Mannschaft gemeint. Ein Team, in dem
 * jemand spielt, geht einem reinen Gegner vor.
 *
 * `loose` nimmt auch Teams mit freier Bezeichnung, etwa «Herren 2» für «II».
 * Das passt für Gegner in derselben Liga, aber nicht für die Frage, ob es ein
 * Team schon gibt: «Damen 1» und «Herren 1» heissen im Kalender gleich.
 */
export function findTeam<T extends NamedTeam>(teams: T[], name: string, loose = false): T | undefined {
  const wanted = splitTeamName(name)
  const club = normalize(wanted.club)
  const number = wanted.suffix ? toNumber(wanted.suffix) : 1
  let best: { team: T; score: number } | undefined
  for (const team of teams) {
    const own = splitTeamName(team.name)
    if (normalize(own.club) !== club) continue
    const label = team.label?.trim() ?? ''
    const named = labelNumber(label)
    if ((named ?? (own.suffix ? toNumber(own.suffix) : 1)) !== number) continue
    const plain = !label || /^(?:I{1,3}|IV|V|VI{1,3}|\d)$/.test(label)
    if (!plain && !loose) continue
    const score = (plain ? 2 : 0) + (team.opponent ? 0 : 1)
    if (!best || score > best.score) best = { team, score }
  }
  return best?.team
}
