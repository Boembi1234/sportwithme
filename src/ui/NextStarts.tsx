import { CaretDown, CaretRight } from '@phosphor-icons/react'
import { useState } from 'react'
import { startCheers, startWhen, type Start } from '../domain/starts'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Murmel } from './Art'
import { Avatar, AvatarStack } from './Avatar'
import { CheerButton } from './Cheer'

/** Zugeklappt nur die nächsten zwei, sonst verdrängt die Liste die Resultate */
const FEW = 2
const MANY = 10

export function useOpenStart() {
  const { openMatch, openContest } = useUi()
  return (start: Start) => (start.contest ? openContest(start.contest.id) : openMatch(start.match!.match.id))
}

/** Der nächste Einsatz eines Freundes, gross zuoberst in Home; das Murmeltier pfeift dazu */
export function StartHero({ start, today, dark }: { start: Start; today: Date; dark: boolean }) {
  const { world } = useAppData()
  const open = useOpenStart()
  const fans = startCheers(start).filter((c) => c.user && c.user.id !== world.me.id)
  return (
    <section aria-label={start.title} className={['relative mx-4 mt-4 overflow-hidden rounded-lg', dark ? 'on-dark bg-ink text-paper' : 'card'].join(' ')}>
      <Murmel name="pfeift" className="pointer-events-none absolute -bottom-6 -right-1 h-48 w-auto" />
      <button type="button" onClick={() => open(start)} className="block w-full px-4 pb-3 pr-36 pt-4 text-left active:opacity-80">
        <span className="t-display block break-words">{start.title}</span>
        <span className={['t-body mt-1 block', dark ? 'text-paper/80' : 'text-ink-2'].join(' ')}>{startWhen(start, today)}</span>
        <span className={['t-body line-clamp-2 block', dark ? 'text-paper/80' : 'text-ink-2'].join(' ')}>{start.what}</span>
      </button>
      {fans.length > 0 && (
        <div className="flex items-center gap-2 px-4 pb-1 pr-36">
          <AvatarStack size={24} people={fans.slice(0, 3).map((c) => ({ user: c.user!, playing: false }))} />
          <span className="t-meta">{fans.length === 1 ? 'feuert an' : 'feuern an'}</span>
        </div>
      )}
      <div className="relative flex px-4 pb-4 pt-2">
        <CheerButton start={start} size="large" dark={dark} />
      </div>
    </section>
  )
}

/** Was danach kommt, Spiele und Wettkämpfe gemischt, zum Aufklappen */
export function NextStarts({ starts, today }: { starts: Start[]; today: Date }) {
  const open = useOpenStart()
  const [all, setAll] = useState(false)
  const shown = starts.slice(0, all ? MANY : FEW)
  const more = Math.min(starts.length, MANY) - FEW
  return (
    <div className="card mx-4 mt-2 overflow-hidden">
      <ul id="freunde-spiele" className="divide-y divide-line">
        {shown.map((start) => (
          <li key={start.key} className="flex items-center pr-3">
            <button type="button" onClick={() => open(start)} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2 text-left active:bg-surface">
              <Avatar user={start.people[0] ?? start.watching[0]} playing={start.people.length > 0} link={false} />
              <span className="min-w-0 flex-1">
                <span className="t-body-strong line-clamp-2 block">{start.title}</span>
                <span className="t-meta block text-ink-2">{startWhen(start, today)}</span>
                <span className="t-meta block truncate text-ink-2">{start.what}</span>
              </span>
            </button>
            {start.people.length > 0 ? <CheerButton start={start} /> : <CaretRight size={20} aria-hidden className="mr-1 shrink-0 text-ink-3" />}
          </li>
        ))}
      </ul>
      {more > 0 && (
        <button
          type="button"
          aria-expanded={all}
          aria-controls="freunde-spiele"
          onClick={() => setAll((o) => !o)}
          className="t-meta-strong flex h-11 w-full items-center justify-center gap-1 border-t border-line active:bg-surface"
        >
          {all ? 'Weniger zeigen' : more === 1 ? 'Noch 1 zeigen' : `${more} weitere zeigen`}
          <CaretDown size={16} aria-hidden className={all ? 'rotate-180' : ''} />
        </button>
      )}
    </div>
  )
}
