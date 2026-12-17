import { Binoculars, CaretRight, MapPin, TShirt } from '@phosphor-icons/react'
import { formatTime } from '../domain/dates'
import { placeLabel } from '../domain/place'
import type { User } from '../domain/types'
import type { MatchInfo, Plan } from '../domain/world'

const firstName = (user: User) => user.name.split(' ')[0]

function names(users: User[]): string {
  const list = users.map(firstName)
  if (list.length <= 1) return list[0] ?? ''
  if (list.length === 2) return `${list[0]} und ${list[1]}`
  return `${list.slice(0, 2).join(', ')} und ${list.length - 2} weitere`
}

/** Eine Zeile mit Datum wie auf einem Ticket: wann, wo, mit wem */
export function PlannedRow({ info, plan, today, onOpen }: { info: MatchInfo; plan?: Plan; today: Date; onOpen(): void }) {
  const playing = info.iPlay
  // Wer sonst noch hingeht oder spielt
  const company = [...info.friendsGoing, ...info.friendsPlaying].filter((u, i, all) => all.findIndex((x) => x.id === u.id) === i)
  const isToday = info.start.toDateString() === today.toDateString()
  const role = playing ? 'Du spielst' : 'Du schaust zu'
  const RoleIcon = playing ? TShirt : Binoculars
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-start gap-4 border-b border-line px-4 py-3 text-left active:bg-surface">
      <span className={['flex w-14 shrink-0 flex-col items-center rounded-md py-2', isToday ? 'bg-accent text-paper' : 'bg-ink text-paper'].join(' ')}>
        <span className="t-caption font-semibold">{isToday ? 'Heute' : info.start.toLocaleDateString('de-CH', { weekday: 'short' }).replace('.', '')}</span>
        <span className="t-title tabular">{info.start.getDate()}.</span>
        <span className="t-caption tabular">{formatTime(info.start)}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-meta flex min-w-0 items-center gap-1">
          <RoleIcon size={16} weight="fill" aria-hidden className={['shrink-0', playing ? 'text-ink' : 'text-fan'].join(' ')} />
          <span className={['shrink-0 font-semibold', playing ? 'text-ink' : 'text-fan'].join(' ')}>{role}</span>
          {company.length > 0 && <span className="min-w-0 truncate text-ink-2">mit {names(company)}</span>}
        </span>
        <span className="t-body-strong block truncate">{info.home.name}</span>
        <span className="t-body-strong block truncate">{info.away.name}</span>
        <span className="t-meta block truncate text-ink-2">
          {placeLabel(info.venue)}
        </span>
        {plan?.note && (
          <span className="t-meta mt-1 flex items-start gap-1">
            <MapPin size={16} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-accent" />
            <span className="min-w-0">Treffpunkt: {plan.note}</span>
          </span>
        )}
      </span>
      <CaretRight size={20} aria-hidden className="shrink-0 self-center text-ink-3" />
    </button>
  )
}
