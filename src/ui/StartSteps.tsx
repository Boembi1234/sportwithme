import { Check, X } from '@phosphor-icons/react'
import { useState } from 'react'
import { account } from '../data'
import type { World } from '../domain/world'
import { useUi } from '../state/Ui'

const HIDDEN = 'sportwithme:start-steps-hidden'

interface Step {
  title: string
  hint: string
  action: string
  done: boolean
  go(): void
}

/** Die drei ersten Schritte nach der Anmeldung; `null`, wenn alles erledigt oder ausgeblendet ist */
export function useStartSteps(world: World): Step[] | null {
  const { openTeamFlow, openFriends } = useUi()
  const [hidden] = useState(() => localStorage.getItem(HIDDEN) === '1')
  if (!account || hidden) return null
  const steps: Step[] = [
    {
      title: 'Dein Team wählen',
      hint: 'Deine Spiele kommen dann von selbst in den Kalender, und Freunde sehen, wo du spielst.',
      action: 'Team wählen',
      done: world.myTeams.length > 0,
      go: () => openTeamFlow({ teamId: null }),
    },
    {
      title: 'Freunde einladen',
      hint: 'Schick deinen Link. Wer ihn öffnet, ist in deiner Crew.',
      action: 'Link teilen',
      done: world.friends.length > 0,
      go: openFriends,
    },
    {
      title: 'Erstes Spiel vormerken',
      hint: 'Such dir in der Fanzone ein Spiel aus und sag, dass du hingehst.',
      action: 'Spiele finden',
      done: world.matches.some((i) => i.iGo || i.iCheckedIn) || world.plans.length > 0,
      go: () => {
        window.location.hash = '#/fanzone'
      },
    },
  ]
  return steps.every((s) => s.done) ? null : steps
}

/** Startkarte im Crew-Feed: drei Schritte, der nächste offene steht vorne */
export function StartSteps({ steps }: { steps: Step[] }) {
  const [gone, setGone] = useState(false)
  if (gone) return null
  const done = steps.filter((s) => s.done).length
  const next = steps.findIndex((s) => !s.done)

  return (
    <section aria-labelledby="start-title" className="mx-4 mt-4 rounded-lg bg-ink p-4 text-paper">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id="start-title" className="t-title">
            Los geht’s
          </h2>
          <p className="t-meta text-paper/70">
            {done} von {steps.length} erledigt
          </p>
        </div>
        <button
          type="button"
          aria-label="Startschritte ausblenden"
          onClick={() => {
            localStorage.setItem(HIDDEN, '1')
            setGone(true)
          }}
          className="-mr-2 -mt-2 grid size-11 place-items-center rounded-full active:bg-paper/10"
        >
          <X size={20} aria-hidden />
        </button>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {steps.map((s, i) => (
          <span key={i} className={['h-1 flex-1 rounded-full', s.done ? 'bg-accent' : 'bg-paper/20'].join(' ')} />
        ))}
      </div>
      <ol className="mt-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 py-2">
            <span
              className={[
                't-meta-strong grid size-7 shrink-0 place-items-center rounded-full',
                step.done ? 'bg-accent text-paper' : i === next ? 'bg-paper text-ink' : 'bg-paper/15 text-paper/70',
              ].join(' ')}
            >
              {step.done ? <Check size={14} weight="bold" aria-label="Erledigt" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={['t-body-strong', step.done ? 'text-paper/60 line-through' : ''].join(' ')}>{step.title}</p>
              {i === next && (
                <>
                  <p className="t-meta mt-0.5 text-paper/70">{step.hint}</p>
                  <button type="button" onClick={step.go} className="t-body-strong mt-2 h-11 rounded-md bg-accent px-4 text-paper active:opacity-80">
                    {step.action}
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
