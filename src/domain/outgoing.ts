import type { User } from './types'
import type { Plan } from './world'

/** Antworten auf eine Einladung, die ich verschickt habe */
export interface InviteTally {
  going: User[]
  open: User[]
  declined: User[]
}

/** Meine Einladungen zu Spielen, die noch nicht begonnen haben; nächstes Spiel zuerst */
export function sentPlans(plans: Plan[], at: Date): Plan[] {
  return plans
    .filter((p) => p.mine === 'organizer' && p.info.start.getTime() > at.getTime() && (p.members.length > 1 || p.others > 0))
    .sort((a, b) => a.info.start.getTime() - b.info.start.getTime())
}

/** Wer zugesagt hat, wer noch nicht geantwortet hat, wer nicht kann */
export function tally(plan: Pick<Plan, 'members'>): InviteTally {
  const t: InviteTally = { going: [], open: [], declined: [] }
  for (const m of plan.members) if (m.status !== 'organizer') t[m.status].push(m.user)
  return t
}

/** «2 von 4 kommen» */
export function comingText(plan: Pick<Plan, 'members'>): string {
  const t = tally(plan)
  const all = t.going.length + t.open.length + t.declined.length
  return `${t.going.length} von ${all} ${t.going.length === 1 ? 'kommt' : 'kommen'}`
}
