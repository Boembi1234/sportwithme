import type { User } from './types'
import type { Plan } from './world'

/** Antworten auf eine Einladung, die ich verschickt habe */
export interface InviteTally {
  going: User[]
  maybe: User[]
  open: User[]
  declined: User[]
}

/** Meine Einladungen zu Spielen, die noch nicht begonnen haben; nächstes Spiel zuerst */
export function sentPlans(plans: Plan[], at: Date): Plan[] {
  return plans
    .filter((p) => p.mine === 'organizer' && p.info.start.getTime() > at.getTime() && (p.members.length > 1 || p.others > 0))
    .sort((a, b) => a.info.start.getTime() - b.info.start.getTime())
}

/** Wer zugesagt hat, wer «Vielleicht» sagt, wer noch nicht geantwortet hat, wer nicht kann */
export function tally(plan: Pick<Plan, 'members'>): InviteTally {
  const t: InviteTally = { going: [], maybe: [], open: [], declined: [] }
  for (const m of plan.members) if (m.status !== 'organizer') t[m.status].push(m.user)
  return t
}

/** Zählt mehrere Einladungen zusammen, z. B. für die Zeile auf Home */
export function tallyCounts(list: InviteTally[]): Record<keyof InviteTally, number> {
  const sum = { going: 0, maybe: 0, open: 0, declined: 0 }
  for (const t of list) for (const k of Object.keys(sum) as (keyof InviteTally)[]) sum[k] += t[k].length
  return sum
}

/** «3 kommen, 1 vielleicht, 2 offen, 1 kann nicht»; leere Gruppen fallen weg */
export function tallyText(c: Record<keyof InviteTally, number>): string {
  const parts = [
    c.going ? `${c.going} ${c.going === 1 ? 'kommt' : 'kommen'}` : '',
    c.maybe ? `${c.maybe} vielleicht` : '',
    c.open ? `${c.open} offen` : '',
    c.declined ? `${c.declined} ${c.declined === 1 ? 'kann' : 'können'} nicht` : '',
  ].filter(Boolean)
  return parts.length ? parts.join(', ') : 'Noch niemand eingeladen'
}

/** Kurzform für eine einzelne Einladung */
export function planTallyText(plan: Pick<Plan, 'members'>): string {
  return tallyText(tallyCounts([tally(plan)]))
}
