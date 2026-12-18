import { Binoculars, CaretLeft, CaretRight, PaperPlaneTilt, TShirt } from '@phosphor-icons/react'
import { ROLE_LABEL, monthGrid, monthTitle, type CalendarEntry, type CalendarRole } from '../domain/calendar'
import { dayKey, formatTime } from '../domain/dates'
import { planTallyText } from '../domain/outgoing'
import { OPEN_PLACE, placeLabel } from '../domain/place'
import type { Plan } from '../domain/world'
import { ownScore } from '../screens/Celebration'
import { SportIcon } from './SportIcon'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Spielen in Tinte, Zuschauen in der Fan-Farbe: überall dieselbe Zuordnung */
export const ROLE_TONE: Record<CalendarRole, { text: string; bg: string; Icon: typeof TShirt }> = {
  play: { text: 'text-ink', bg: 'bg-ink', Icon: TShirt },
  watch: { text: 'text-fan', bg: 'bg-fan', Icon: Binoculars },
}

/** «Du spielst» oder «Du schaust zu» mit Symbol in der Rollenfarbe */
export function RoleTag({ role, past = false, maybe = false, className = '' }: { role: CalendarRole; past?: boolean; maybe?: boolean; className?: string }) {
  const { text, Icon } = ROLE_TONE[role]
  return (
    <span className={['t-meta-strong flex items-center gap-1', text, className].join(' ')}>
      <Icon size={16} weight={maybe ? 'regular' : 'fill'} aria-hidden className="shrink-0" />
      {maybe ? MAYBE_LABEL : past ? ROLE_LABEL[role].past : ROLE_LABEL[role].now}
    </span>
  )
}

/** Antwort auf eine Einladung, die noch offen bleiben soll */
export const MAYBE_LABEL = 'Vielleicht'

interface MonthGridProps {
  month: Date
  today: Date
  selected: string
  entries: CalendarEntry[]
  onMonth(delta: number): void
  onSelect(day: string): void
}

/** Monat mit Punkten: schwarz, wo ich spiele, pink, wo ich zuschaue */
export function MonthGrid({ month, today, selected, entries, onMonth, onSelect }: MonthGridProps) {
  const roles = new Map<string, Set<CalendarRole | 'maybe'>>()
  for (const e of entries) roles.set(e.info.day, (roles.get(e.info.day) ?? new Set()).add(e.maybe ? 'maybe' : e.role))
  const todayKey = dayKey(today)
  return (
    <section aria-label={`Kalender ${monthTitle(month)}`} className="px-2 pt-2">
      <div className="flex items-center justify-between px-2">
        <h2 className="t-title">{monthTitle(month)}</h2>
        <div className="-mr-2 flex">
          <button type="button" aria-label="Voriger Monat" onClick={() => onMonth(-1)} className="grid size-11 place-items-center rounded-full active:bg-surface">
            <CaretLeft size={20} aria-hidden />
          </button>
          <button type="button" aria-label="Nächster Monat" onClick={() => onMonth(1)} className="grid size-11 place-items-center rounded-full active:bg-surface">
            <CaretRight size={20} aria-hidden />
          </button>
        </div>
      </div>
      <div className="mt-1 grid grid-cols-7" aria-hidden>
        {WEEKDAYS.map((d) => (
          <span key={d} className="t-caption py-1 text-center text-ink-2">
            {d}
          </span>
        ))}
      </div>
      <div role="grid" className="grid grid-cols-7">
        {monthGrid(month).map((day) => {
          const key = dayKey(day)
          const inMonth = day.getMonth() === month.getMonth()
          const here = roles.get(key)
          const isSelected = key === selected
          const isToday = key === todayKey
          const label = [
            day.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }),
            here?.has('play') ? 'du spielst' : '',
            here?.has('watch') ? 'du schaust zu' : '',
            here?.has('maybe') ? 'vielleicht' : '',
          ]
            .filter(Boolean)
            .join(', ')
          return (
            <button
              key={key}
              type="button"
              role="gridcell"
              aria-selected={isSelected}
              aria-label={label}
              onClick={() => onSelect(key)}
              className="flex h-13 flex-col items-center pt-1 active:opacity-60"
            >
              <span
                className={[
                  't-body tabular grid size-8 place-items-center rounded-full',
                  isSelected ? 'bg-ink font-semibold text-paper' : isToday ? 'font-semibold inset-ring-2 inset-ring-ink' : '',
                  !inMonth && !isSelected ? 'text-ink-3' : '',
                ].join(' ')}
              >
                {day.getDate()}
              </span>
              <span className="mt-1 flex h-1.5 gap-1">
                {here?.has('play') && <span className="size-1.5 rounded-full bg-ink" />}
                {here?.has('watch') && <span className="size-1.5 rounded-full bg-fan" />}
                {here?.has('maybe') && !here.has('watch') && <span className="size-1.5 rounded-full inset-ring-1 inset-ring-fan" />}
              </span>
            </button>
          )
        })}
      </div>
      <p className="t-meta flex gap-4 px-2 pb-2 pt-1 text-ink-2">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-ink" />
          {ROLE_LABEL.play.filter}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-fan" />
          {ROLE_LABEL.watch.filter}
        </span>
      </p>
    </section>
  )
}

/** Termin in der Agenda: Rolle als Farbbalken links, Zeit, Teams, Ort; vorbei mit Resultat */
export function CalendarRow({ entry, sent, onOpen }: { entry: CalendarEntry; sent?: Plan; onOpen(): void }) {
  const { info, role, past, teamId, maybe } = entry
  const score = past && info.result ? (teamId ? ownScore(info, teamId) : `${info.result.home}:${info.result.away}`) : null
  const place = info.venue.name === OPEN_PLACE ? '' : placeLabel(info.venue)
  return (
    <button
      type="button"
      onClick={onOpen}
      className={['flex w-full items-stretch gap-3 py-2 pl-4 pr-4 text-left active:bg-surface', past ? 'opacity-60' : ''].join(' ')}
    >
      <span aria-hidden className={['w-1 shrink-0 rounded-full', maybe ? 'bg-fan/30' : ROLE_TONE[role].bg].join(' ')} />
      <span className="flex w-11 shrink-0 flex-col gap-1 py-1">
        <time dateTime={info.match.start} className="t-body-strong tabular">
          {formatTime(info.start)}
        </time>
        <SportIcon sport={info.sport} size={20} aria-hidden className="text-ink-2" />
      </span>
      <span className="min-w-0 flex-1 py-1">
        <RoleTag role={role} past={past} maybe={maybe} />
        <span className="t-body-strong block truncate">{info.home.name}</span>
        <span className="t-body-strong block truncate">{info.away.name}</span>
        {place && <span className="t-meta block truncate text-ink-2">{place}</span>}
        {sent && !past && <SentLine plan={sent} />}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {score && <span className="t-body-strong tabular">{score}</span>}
        <CaretRight size={16} aria-hidden className="text-ink-2" />
      </span>
    </button>
  )
}

/** Unter Terminen, zu denen ich eingeladen habe: wie die Antworten stehen */
export function SentLine({ plan }: { plan: Pick<Plan, 'members'> }) {
  return (
    <span className="t-meta mt-1 flex items-start gap-1 text-ink-2">
      <PaperPlaneTilt size={16} aria-hidden className="mt-0.5 shrink-0" />
      <span className="min-w-0">Eingeladen: {planTallyText(plan)}</span>
    </span>
  )
}
