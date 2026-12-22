import type { Person, User } from './types'

/** «Anna», «Anna und Ben», «Anna, Ben und 8 weiteren», nach «Befreundet mit» */
export function mutualNames(names: string[], total: number): string {
  const shown = total > 3 ? names.slice(0, 2) : names
  const rest = total - shown.length
  const parts = rest > 0 ? [...shown, rest === 1 ? '1 weiteren Person' : `${rest} weiteren`] : shown
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}`
}

/** «Befreundet mit Anna», «10 gemeinsame Freunde» */
export function mutualLine(friends: User[], person: Person): string {
  if (person.mutualIds.length !== 1) return `${person.mutualIds.length} gemeinsame Freunde`
  const friend = friends.find((u) => u.id === person.mutualIds[0])
  return friend ? `Befreundet mit ${friend.name.split(' ')[0]}` : '1 gemeinsamer Freund'
}

/** «Lucas» → «Lucas'», «Mia» → «Mias» */
export function possessive(name: string): string {
  return /[sxzß]$/i.test(name) ? `${name}'` : `${name}s`
}
