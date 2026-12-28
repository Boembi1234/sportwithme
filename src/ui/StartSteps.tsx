import { Check, X } from '@phosphor-icons/react'
import { useState } from 'react'
import { account, dataSource } from '../data'
import { friendUrl, inviteUrl } from '../screens/Account'
import { Murmel } from './Art'
import { shareLink } from './share'
import { ownContests } from '../domain/contests'
import { now } from '../domain/clock'
import type { World } from '../domain/world'
import { useUi } from '../state/Ui'

// Pro Konto, damit ein neues Konto auf demselben Gerät wieder alle Schritte sieht
const hiddenKey = () => `sportwithme:start-steps-hidden:${account?.id ?? 'demo'}`
const invitedKey = () => `sportwithme:crew-invited:${account?.id ?? 'demo'}`

/** Eigenen Einladungslink teilen; danach gilt der Schritt «Crew einladen» als erledigt */
/** Eigener Einladungslink; ohne Konto (Demo) die Startseite */
export async function myInviteUrl() {
  const code = await dataSource.getInviteCode?.().catch(() => null)
  return code ? inviteUrl(code) : account ? friendUrl(account.id) : window.location.origin
}

export async function shareCrewLink() {
  const url = await myInviteUrl()
  await shareLink('Komm zu mir auf Sportwithme, dann sehen wir, wo wir spielen und zuschauen:', url)
  localStorage.setItem(invitedKey(), '1')
}

interface Step {
  title: string
  hint: string
  action: string
  done: boolean
  go(): void
}

/** Die ersten Schritte nach der Anmeldung; `null`, wenn alles erledigt oder ausgeblendet ist */
export function useStartSteps(world: World): Step[] | null {
  const { openTeamFlow, openPost } = useUi()
  const [hidden] = useState(() => localStorage.getItem(hiddenKey()) === '1')
  const [invited, setInvited] = useState(() => localStorage.getItem(invitedKey()) === '1')
  if (!account || hidden) return null
  const team = world.myTeams[0]
  const at = now()
  const hasSchedule = Boolean(team?.calendarUrl) || world.matches.some((i) => i.ownMatch && i.start > at)
  // Reihenfolge: Team, dann posten, dann Freunde. Ohne Team ergibt Posten wenig Sinn.
  const active = ownContests(world).length > 0 || world.announced.some((c) => c.user.id === world.me.id)
  // Wer ohne Team postet, braucht den Team-Schritt nicht
  const teamStep: Step[] = team
    ? [
        {
          title: 'Spielplan holen',
          hint: 'Mit dem Kalender deines Verbands stehen deine Spiele schon da: Nach dem Spiel tippst du nur noch das Resultat, und deine Freunde sehen, wann du spielst.',
          action: 'Spielplan holen',
          done: hasSchedule,
          go: () => openTeamFlow({ teamId: team.id, step: 'import' }),
        },
      ]
    : active
      ? []
      : [
        {
          title: 'Team wählen',
          hint: 'Dein Team steht auf deinem Profil und bei jedem Resultat. Name und Sportart genügen.',
          action: 'Team suchen',
          done: false,
          go: () => openTeamFlow({ teamId: null }),
        },
      ]
  const steps: Step[] = [
    ...teamStep,
    {
      ...(team
        ? {
            title: 'Erstes Spiel posten',
            hint: 'Gegner, Resultat, deine Tore: mehr braucht es nicht. Damit beginnt deine Saison mit Bilanz, Serie und Rangliste unter Freunden.',
            action: 'Spiel posten',
            go: () => openPost(undefined, 'played'),
          }
        : {
            title: 'Ersten Beitrag posten',
            hint: 'Ein Spiel oder ein Wettkampf, in jeder Sportart. Das Resultat genügt, ein Foto macht mehr daraus.',
            action: 'Posten',
            go: () => openPost(),
          }),
      done: active || world.matches.some((i) => i.myReport),
    },
    {
      title: 'Freunde einladen',
      hint: 'Schick deinen Link an Freunde und Teamkollegen. Wer mitmacht, sieht deine Beiträge und du ihre.',
      action: 'Link teilen',
      done: invited || world.friends.some((u) => !u.followed),
      go: () => void shareCrewLink().then(() => setInvited(true)),
    },
  ]
  return steps.every((s) => s.done) ? null : steps
}

/** Startkarte im Crew-Feed: die Schritte, der nächste offene steht vorne */
export function StartSteps({ steps }: { steps: Step[] }) {
  const [gone, setGone] = useState(false)
  if (gone) return null
  const done = steps.filter((s) => s.done).length
  const next = steps.findIndex((s) => !s.done)

  return (
    <section aria-labelledby="start-title" className="mx-4 mt-4 rounded-lg bg-ink p-4 text-paper">
      <div className="flex items-start gap-3">
        <Murmel name="jubelt" className="h-16 w-auto shrink-0" />
        <div className="min-w-0 flex-1 self-center">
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
            localStorage.setItem(hiddenKey(), '1')
            setGone(true)
          }}
          className="-mr-2 -mt-2 grid size-11 place-items-center rounded-full active:bg-paper/10"
        >
          <X size={20} aria-hidden />
        </button>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {steps.map((s, i) => (
          <span key={i} className={['h-1 flex-1 rounded-full', s.done ? 'bg-gold' : 'bg-paper/20'].join(' ')} />
        ))}
      </div>
      <ol className="mt-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 py-2">
            <span
              className={[
                't-meta-strong grid size-7 shrink-0 place-items-center rounded-full',
                step.done ? 'bg-paper/15 text-paper' : i === next ? 'bg-paper text-ink' : 'bg-paper/15 text-paper/70',
              ].join(' ')}
            >
              {step.done ? <Check size={14} weight="bold" aria-label="Erledigt" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={['t-body-strong', step.done ? 'text-paper/60 line-through' : ''].join(' ')}>{step.title}</p>
              {i === next && (
                <>
                  <p className="t-meta mt-0.5 text-paper/70">{step.hint}</p>
                  <button type="button" onClick={step.go} className="t-body-strong mt-2 h-13 rounded-full bg-gold px-5 text-ink active:opacity-80">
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
