import { CaretRight, Check, PaperPlaneTilt, UserPlus } from '@phosphor-icons/react'
import { useState } from 'react'
import { now } from '../domain/clock'
import { formatDateShort, formatTime } from '../domain/dates'
import { planTallyText, sentPlans, tally, tallyCounts, tallyText } from '../domain/outgoing'
import type { User } from '../domain/types'
import type { Plan } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar } from './Avatar'
import { MAYBE_LABEL } from './Calendar'
import { Sheet } from './Sheet'

const firstName = (user: User) => user.name.split(' ')[0]

/** Wer auf meine Einladung wie geantwortet hat: zugesagt als Avatare, offen als Zeilen, abgesagt blass */
export function SentPlanDetail({ plan }: { plan: Plan }) {
  const t = tally(plan)
  const waiting = [...t.maybe.map((user) => ({ user, maybe: true })), ...t.open.map((user) => ({ user, maybe: false }))]
  return (
    <div>
      {t.going.length > 0 && (
        <div className="mt-4">
          <h4 className="t-meta-strong text-ink-2">Kommen ({t.going.length})</h4>
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-3">
            {t.going.map((u) => (
              <li key={u.id} className="flex w-14 flex-col items-center">
                <span className="relative">
                  <Avatar user={u} />
                  <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-fan text-paper ring-2 ring-paper">
                    <Check size={10} weight="bold" aria-hidden />
                  </span>
                </span>
                <span className="t-caption mt-1 w-full truncate text-center text-ink-2">{firstName(u)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {waiting.length > 0 && (
        <div className="mt-4">
          <h4 className="t-meta-strong text-ink-2">Noch keine Zusage ({waiting.length})</h4>
          <ul className="mt-1">
            {waiting.map(({ user, maybe }) => (
              <li key={user.id} className="flex min-h-12 items-center gap-3 py-1">
                <Avatar user={user} />
                <span className="t-body-strong min-w-0 flex-1 truncate">{user.name}</span>
                <span className={['t-meta shrink-0', maybe ? 'text-fan' : 'text-ink-2'].join(' ')}>
                  {maybe ? MAYBE_LABEL : 'Keine Antwort'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {t.declined.length > 0 && (
        <p className="t-meta mt-3 text-ink-3">
          Kann nicht: {t.declined.map(firstName).join(', ')}
        </p>
      )}
      {plan.others > 0 && (
        <p className="t-meta mt-1 text-ink-3">
          Dazu {plan.others} {plan.others === 1 ? 'Person' : 'Personen'} ausserhalb deiner Crew
        </p>
      )}
    </div>
  )
}

/** Ein Spiel in der Übersicht: wann, wer, wie viele, und weitere einladen */
function SentGroup({ plan, onLeave }: { plan: Plan; onLeave(): void }) {
  const { openMatch, openPlan } = useUi()
  const { info } = plan
  return (
    <section className="border-b border-line px-4 py-5" aria-label={`${info.home.name} gegen ${info.away.name}`}>
      <button
        type="button"
        onClick={() => {
          onLeave()
          openMatch(info.match.id)
        }}
        className="flex w-full items-center gap-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="t-meta block text-ink-2">
            {info.ownMatch ? 'Du spielst, ' : ''}
            {formatDateShort(info.start)}, {formatTime(info.start)}
          </span>
          <span className="t-body-strong block truncate">
            {info.home.name} gegen {info.away.name}
          </span>
          <span className="t-meta-strong mt-1 block">{planTallyText(plan)}</span>
        </span>
        <CaretRight size={16} aria-hidden className="shrink-0 text-ink-2" />
      </button>
      <SentPlanDetail plan={plan} />
      <button
        type="button"
        onClick={() => {
          onLeave()
          openPlan(info.match.id)
        }}
        className="t-body-strong mt-3 flex h-11 items-center gap-2 text-ink active:text-ink-2"
      >
        <UserPlus size={20} aria-hidden />
        Weitere einladen
      </button>
    </section>
  )
}

/** Zeile auf Home mit allen meinen Einladungen; öffnet die Übersicht pro Spiel */
export function SentInvites({ className = '' }: { className?: string }) {
  const { world } = useAppData()
  const [open, setOpen] = useState(false)
  const plans = sentPlans(world.plans, now())
  if (plans.length === 0) return null
  const counts = tallyCounts(plans.map(tally))
  const games = plans.length === 1 ? '1 Spiel' : `${plans.length} Spiele`
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={['flex min-h-16 w-full items-center gap-3 border-y border-line px-4 py-3 text-left active:bg-surface', className].join(' ')}
      >
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-surface">
          <PaperPlaneTilt size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="t-body-strong block">Deine Einladungen</span>
          <span className="t-meta block text-ink-2">
            {games}, {tallyText(counts)}
          </span>
        </span>
        <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label="Deine Einladungen">
        <div className="pb-8">
          <h2 className="t-display px-4">Deine Einladungen</h2>
          <p className="t-meta mt-1 px-4 text-ink-2">
            {games}, {tallyText(counts)}
          </p>
          <div className="mt-2">
            {plans.map((p) => (
              <SentGroup key={p.info.match.id} plan={p} onLeave={() => setOpen(false)} />
            ))}
          </div>
        </div>
      </Sheet>
    </>
  )
}
