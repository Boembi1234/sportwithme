import { MapPin } from '@phosphor-icons/react'
import { useId, useRef, useState } from 'react'
import { now } from '../domain/clock'
import { formatDateShort, formatTime } from '../domain/dates'
import { answerText, dueInvites } from '../domain/invites'
import { placeLabel } from '../domain/place'
import type { InvitationStatus, User } from '../domain/types'
import type { Plan } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar, AvatarStack } from './Avatar'
import { Button } from './Button'
import { MAYBE_LABEL } from './Calendar'
import { showToast } from './Feedback'

const firstName = (user: User) => user.name.split(' ')[0]
const keyOf = (plan: Plan) => `${plan.organizer.id}:${plan.info.match.id}`

/** In dieser Sitzung mit «Vielleicht» beantwortet: nicht gleich wieder zeigen */
const deferred = new Set<string>()

/** Einladungen, die jetzt eine Antwort brauchen; dieselben wie im Stapel */
export function pendingInvites(plans: Plan[]): Plan[] {
  return dueInvites(plans, now()).filter((p) => !deferred.has(keyOf(p)))
}

function names(list: string[]): string {
  if (list.length <= 1) return list[0] ?? ''
  if (list.length === 2) return `${list[0]} und ${list[1]}`
  return `${list.slice(0, 2).join(', ')} und ${list.length - 2} weitere`
}

/** Die drei Antworten; überall gleich, im Stapel und im Spieldetail */
export function InviteAnswers({ plan, onAnswered }: { plan: Plan; onAnswered?(status: InvitationStatus): void }) {
  const { answerInvitation } = useAppData()
  const [busy, setBusy] = useState(false)
  const before = plan.mine === 'organizer' ? 'open' : plan.mine

  async function answer(status: InvitationStatus) {
    setBusy(true)
    // Vor dem Speichern merken, damit die Karte nicht kurz als «bald» zurückkommt
    if (status === 'maybe') deferred.add(keyOf(plan))
    try {
      await answerInvitation(plan.info.match.id, plan.organizer.id, status)
      onAnswered?.(status)
      showToast(answerText(status, firstName(plan.organizer)), () => {
        deferred.delete(keyOf(plan))
        void answerInvitation(plan.info.match.id, plan.organizer.id, before)
      })
    } catch {
      deferred.delete(keyOf(plan))
      showToast('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="primary" disabled={busy} onClick={() => answer('going')}>
        Ich komme
      </Button>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={busy} onClick={() => answer('maybe')} className={plan.mine === 'maybe' ? 'hidden' : ''}>
          {MAYBE_LABEL}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => answer('declined')}>
          Kann nicht
        </Button>
      </div>
    </div>
  )
}

/** Eine Einladung als Karte: wer lädt ein, welches Spiel, wann, wo, wer schon kommt */
function InviteCard({ plan, className }: { plan: Plan; className: string }) {
  const { world } = useAppData()
  const { openMatch } = useUi()
  const { info, organizer } = plan
  const plays = info.friendsPlaying.some((u) => u.id === organizer.id)
  const coming = plan.members.filter((m) => m.user.id !== world.me.id && m.user.id !== organizer.id && m.status === 'going').map((m) => m.user)
  const people = [organizer, ...coming]
  const lead = plays ? `${firstName(organizer)} spielt und lädt dich ein` : `${firstName(organizer)} lädt dich ein`
  const days = Math.round((info.start.getTime() - now().getTime()) / 86_400_000)
  return (
    <article aria-label={lead} className={['flex shrink-0 snap-start flex-col rounded-lg border border-line bg-paper p-4', className].join(' ')}>
      <button type="button" onClick={() => openMatch(info.match.id)} className="block flex-1 text-left active:opacity-70">
        <span className="flex items-center gap-3">
          <Avatar user={organizer} link={false} />
          <span className="min-w-0">
            <span className="t-body-strong block truncate">{lead}</span>
            {plan.mine === 'maybe' ? (
              <span className="t-meta-strong block text-fan">Du hast «Vielleicht» gesagt. {days <= 0 ? 'Das Spiel ist heute.' : days === 1 ? 'Das Spiel ist morgen.' : 'Das Spiel ist bald.'}</span>
            ) : (
              <span className="t-meta block text-ink-2">
                {formatDateShort(info.start)}, {formatTime(info.start)}
              </span>
            )}
          </span>
        </span>
        <span className="t-title mt-4 block truncate">{info.home.name}</span>
        <span className="t-title block truncate">{info.away.name}</span>
        <span className="t-meta mt-1 block truncate text-ink-2">
          {plan.mine === 'maybe' ? `${formatDateShort(info.start)}, ${formatTime(info.start)}, ` : ''}
          {placeLabel(info.venue)}
        </span>
        {plan.note && (
          <span className="t-meta mt-3 flex items-start gap-1">
            <MapPin size={16} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-accent" />
            <span className="min-w-0">{plan.note}</span>
          </span>
        )}
        <span className="mt-3 flex items-center gap-2">
          <AvatarStack people={people.map((user) => ({ user, playing: user.id === organizer.id && plays }))} size={24} />
          <span className="t-meta min-w-0 text-ink-2">
            {coming.length > 0 ? `${names([firstName(organizer), ...coming.map(firstName)])} ${plays ? 'sind dabei' : 'kommen'}` : `${firstName(organizer)} ${plays ? 'spielt' : 'kommt'}`}
          </span>
        </span>
      </button>
      <div className="mt-4">
        <InviteAnswers plan={plan} />
      </div>
    </article>
  )
}

/**
 * Einladungen zuoberst: eine Karte pro Einladung, mehrere zum Durchwischen.
 * Jede Antwort nimmt die Karte weg, die nächste rückt nach.
 */
export function InviteDeck({ className = '' }: { className?: string }) {
  const { world } = useAppData()
  const [index, setIndex] = useState(0)
  const strip = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const items = pendingInvites(world.plans)
  if (items.length === 0) return null
  const many = items.length > 1
  const shown = Math.min(index, items.length - 1) + 1

  function onScroll() {
    const el = strip.current
    const card = el?.firstElementChild as HTMLElement | null
    if (!el || !card) return
    setIndex(Math.round(el.scrollLeft / (card.offsetWidth + 12)))
  }

  return (
    <section aria-labelledby={titleId} className={className}>
      <h2 id={titleId} className="t-title flex items-baseline justify-between px-4">
        {many ? `${items.length} Einladungen` : 'Einladung'}
        {many && (
          <span className="t-meta tabular text-ink-2" aria-live="polite">
            {shown} von {items.length}
          </span>
        )}
      </h2>
      <div ref={strip} onScroll={onScroll} className="no-scrollbar mt-2 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
        {items.map((plan) => (
          <InviteCard key={keyOf(plan)} plan={plan} className={many ? 'w-[86%]' : 'w-full'} />
        ))}
      </div>
    </section>
  )
}
