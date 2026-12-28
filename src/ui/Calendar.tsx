import { Binoculars, CaretLeft, CaretRight, PaperPlaneTilt, Trophy, TShirt } from '@phosphor-icons/react'
import { ROLE_LABEL, monthGrid, monthTitle, type CalendarEntry, type CalendarRole } from '../domain/calendar'
import { dayKey, formatTime } from '../domain/dates'
import { comingText } from '../domain/outgoing'
import { OPEN_PLACE, placeLabel } from '../domain/place'
import type { ContestEntry, Plan } from '../domain/world'
import { ownScore } from '../screens/Celebration'
import { SportGlyph } from './SportGlyph'
import { SportIcon } from './SportIcon'

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Spielen in Tinte, Zuschauen in der Fan-Farbe: überall dieselbe Zuordnung */
export const ROLE_TONE: Record<CalendarRole, { text: string; bg: string; Icon: typeof TShirt }> = {
  play: { text: 'text-ink', bg: 'bg-ink', Icon: TShirt },
  watch: { text: 'text-fan-text', bg: 'bg-fan', Icon: Binoculars },
}

/** «Du spielst» oder «Du schaust zu» mit Symbol in der Rollenfarbe */
export function RoleTag({ role, past = false, className = '' }: { role: CalendarRole; past?: boolean; className?: string }) {
  const { text, Icon } = ROLE_TONE[role]
  return (
    <span className={['t-meta-strong flex items-center gap-1', text, className].join(' ')}>
      <Icon size={16} weight="fill" aria-hidden className="shrink-0" />
      {past ? ROLE_LABEL[role].past : ROLE_LABEL[role].now}
    </span>
  )
}

/** Antwort auf eine Einladung, die noch offen bleiben soll */

interface MonthGridProps {
  month: Date
  today: Date
  selected: string
  entries: CalendarEntry[]
  /** Tage meiner angekündigten Wettkämpfe */
  contestDays?: string[]
  onMonth(delta: number): void
  onSelect(day: string): void
}

/** Monat mit Punkten: schwarz, wo ich spiele, pink, wo ich zuschaue */
export function MonthGrid({ month, today, selected, entries, contestDays = [], onMonth, onSelect }: MonthGridProps) {
  const roles = new Map<string, Set<CalendarRole>>()
  for (const e of entries) roles.set(e.info.day, (roles.get(e.info.day) ?? new Set()).add(e.role))
  for (const day of contestDays) roles.set(day, (roles.get(day) ?? new Set()).add('play'))
  const todayKey = dayKey(today)
  return (
    <section aria-label={`Kalender ${monthTitle(month)}`} className="card mx-4 mt-1 px-2 pt-2">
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
  const { info, role, past, teamId } = entry
  const score = past && info.result ? (teamId ? ownScore(info, teamId) : `${info.result.home}:${info.result.away}`) : null
  const place = info.venue.name === OPEN_PLACE ? '' : placeLabel(info.venue)
  return (
    <button
      type="button"
      onClick={onOpen}
      className={['card mx-4 mb-2 flex w-[calc(100%-2rem)] items-stretch gap-3 px-4 py-3 text-left active:bg-surface', past ? 'opacity-70' : ''].join(' ')}
    >
      <span aria-hidden className={['w-1 shrink-0 rounded-full', ROLE_TONE[role].bg].join(' ')} />
      <span className="flex w-11 shrink-0 flex-col gap-1 py-1">
        <time dateTime={info.match.start} className="t-body-strong tabular">
          {formatTime(info.start)}
        </time>
        <SportIcon sport={info.sport} size={20} aria-hidden className="text-ink-2" />
      </span>
      <span className="min-w-0 flex-1 py-1">
        <RoleTag role={role} past={past} />
        <span className="t-body-strong block truncate">{info.home.name}</span>
        <span className="t-body-strong block truncate">{info.away.name}</span>
        {place && <span className="t-meta block truncate text-ink-2">{place}</span>}
        {sent && !past && <SentLine plan={sent} />}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {score && <span className="t-body-strong tabular">{score}</span>}
        <CaretRight size={16} aria-hidden className="text-ink-3" />
      </span>
    </button>
  )
}

/** Angekündigter Wettkampf in der Agenda, wie ein Spiel, bei dem ich antrete */
export function ContestRow({ contest, onOpen }: { contest: ContestEntry; onOpen(): void }) {
  return (
    <button type="button" onClick={onOpen} className="card mx-4 mb-2 flex w-[calc(100%-2rem)] items-stretch gap-3 px-4 py-3 text-left active:bg-surface">
      <span aria-hidden className={['w-1 shrink-0 rounded-full', ROLE_TONE.play.bg].join(' ')} />
      <span className="flex w-11 shrink-0 flex-col gap-1 py-1">
        {contest.start && <time className="t-body-strong tabular">{contest.start}</time>}
        <SportGlyph sport={contest.sport} size={20} aria-hidden className="text-ink-2" />
      </span>
      <span className="min-w-0 flex-1 py-1">
        <span className="t-meta-strong flex items-center gap-1">
          <Trophy size={16} weight="fill" aria-hidden className="shrink-0" />
          Dein Wettkampf
        </span>
        <span className="t-body-strong block break-words">{contest.event}</span>
        <span className="t-meta block truncate text-ink-2">
          {contest.sport}
          {contest.cheers.length > 0 ? `, ${contest.cheers.length} ${contest.cheers.length === 1 ? 'feuert' : 'feuern'} an` : ''}
        </span>
      </span>
      <CaretRight size={16} aria-hidden className="shrink-0 self-center text-ink-3" />
    </button>
  )
}

/** Unter Terminen, zu denen ich eingeladen habe: wie die Antworten stehen */
export function SentLine({ plan }: { plan: Pick<Plan, 'members'> }) {
  return (
    <span className="t-meta mt-1 flex items-start gap-1 text-ink-2">
      <PaperPlaneTilt size={16} aria-hidden className="mt-0.5 shrink-0" />
      <span className="min-w-0">Eingeladen: {comingText(plan)}</span>
    </span>
  )
}
