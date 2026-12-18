import type { InvitationStatus } from './types'
import type { Plan } from './world'

/** So lange vor Anpfiff kommt eine «Vielleicht»-Einladung zurück in den Stapel */
export const ASK_AGAIN_MS = 48 * 3_600_000
/** Ab Anpfiff fragt niemand mehr */
const OPEN_UNTIL_MS = 0

/** Einladungen an mich, die eine Antwort brauchen: offene, und «Vielleicht» kurz vor dem Spiel */
export function dueInvites(plans: Pick<Plan, 'mine' | 'info'>[], at: Date): Plan[] {
  return (plans as Plan[])
    .filter((p) => {
      const left = p.info.start.getTime() - at.getTime()
      if (left < OPEN_UNTIL_MS) return false
      return p.mine === 'open' || (p.mine === 'maybe' && left <= ASK_AGAIN_MS)
    })
    .sort((a, b) => a.info.start.getTime() - b.info.start.getTime())
}

/** Rückmeldung nach der Antwort, mit dem Namen der Person, die eingeladen hat */
export function answerText(status: InvitationStatus, organizer: string): string {
  if (status === 'going') return `Zugesagt. ${organizer} sieht es, und es steht in deinem Kalender.`
  if (status === 'maybe') return 'Gemerkt. Kurz vor dem Spiel fragen wir nochmals.'
  if (status === 'declined') return `Abgesagt. ${organizer} sieht es.`
  return 'Wieder offen.'
}
