import type { InvitationStatus } from './types'
import type { Plan } from './world'

/** Einladungen an mich ohne Antwort, zu Spielen, die noch nicht begonnen haben; nächstes zuerst */
export function dueInvites(plans: Pick<Plan, 'mine' | 'info'>[], at: Date): Plan[] {
  return (plans as Plan[])
    .filter((p) => p.mine === 'open' && p.info.start.getTime() > at.getTime())
    .sort((a, b) => a.info.start.getTime() - b.info.start.getTime())
}

/** Rückmeldung nach der Antwort, mit dem Namen der Person, die eingeladen hat */
export function answerText(status: InvitationStatus, organizer: string): string {
  if (status === 'going') return `Zugesagt. ${organizer} sieht es, und es steht in deinem Kalender.`
  if (status === 'declined') return `Abgesagt. ${organizer} sieht es.`
  return 'Wieder offen.'
}
