import { mutualNames, possessive } from './people'
import { isOver, outcome, type Outcome } from './reports'
import type { Team, User } from './types'
import type { MatchInfo, World } from './world'

/** Ein Resultat aus einem Team, das jemand anderes eingetragen hat */
export interface TeamResult {
  info: MatchInfo
  team: Team
  /** Wer in diesem Team spielt; ob die Person an dem Tag dabei war, wissen wir nicht */
  people: User[]
  outcome: Outcome
}

const DAY_MS = 86_400_000

/**
 * Resultate der Teams dieser Personen, zu denen sie selbst nichts gepostet
 * haben. Das Resultat gilt für das ganze Team, sobald es jemand einträgt.
 */
export function teamResults(world: World, at: Date, include: (user: User) => boolean = () => true, days = 14): TeamResult[] {
  const everyone = [world.me, ...world.friends].filter(include)
  return world.matches
    .filter((info) => info.result && isOver(info, at) && at.getTime() - info.start.getTime() < days * DAY_MS)
    .filter((info) => !info.reports.some((r) => include(r.user)))
    .flatMap((info): TeamResult[] => {
      const sides = [info.home, info.away].map((team) => ({ team, people: everyone.filter((u) => u.teamIds.includes(team.id)) }))
      // Mein Team geht vor, sonst das mit mehr Bekannten
      const weight = (people: User[]) => (people.some((u) => u.isMe) ? 1000 : 0) + people.length
      const side = weight(sides[1].people) > weight(sides[0].people) ? sides[1] : sides[0]
      return side.people.length ? [{ info, ...side, outcome: outcome(info, side.team.id)! }] : []
    })
    .sort((a, b) => b.info.start.getTime() - a.info.start.getTime())
}

const ENDED: Record<Outcome, string> = { win: 'gewonnen', loss: 'verloren', draw: 'unentschieden gespielt' }

/** «Dein Team hat gewonnen», «Nicos Team hat verloren», «Das Team von Nico und Lena hat gewonnen» */
export function teamResultLine({ people, outcome }: Pick<TeamResult, 'people' | 'outcome'>): string {
  const names = people.map((u) => u.name.split(' ')[0])
  const team = people.some((u) => u.isMe) ? 'Dein Team' : names.length === 1 ? `${possessive(names[0])} Team` : `Das Team von ${mutualNames(names, names.length)}`
  return `${team} hat ${ENDED[outcome]}`
}
