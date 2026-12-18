import { useRef, useState, type ReactNode } from 'react'
import { SPORT_LABEL, type Sport, type User } from '../domain/types'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { SportIcon } from '../ui/SportIcon'
import { SampleCard } from './Welcome'

const FRIENDS: { user: User; sport: Sport }[] = [
  { user: { id: 'lena', name: 'Lena' } as User, sport: 'unihockey' },
  { user: { id: 'tim', name: 'Tim' } as User, sport: 'fussball' },
  { user: { id: 'sara', name: 'Sara' } as User, sport: 'volleyball' },
]

/** Seite 1: Freunde in drei Sportarten, bei allen fehlt, wann und wie */
function Unknown() {
  return (
    <ul aria-hidden className="rounded-lg border border-line">
      {FRIENDS.map(({ user, sport }, i) => (
        <li key={user.id} className={['flex items-center gap-3 px-4 py-3', i > 0 ? 'border-t border-line' : ''].join(' ')}>
          <Avatar user={user} link={false} />
          <span className="min-w-0 flex-1">
            <span className="t-body-strong block">{user.name}</span>
            <span className="t-meta flex items-center gap-1 text-ink-2">
              <SportIcon sport={sport} size={16} aria-hidden />
              {SPORT_LABEL[sport]}, wann?
            </span>
          </span>
          <span className="t-title tabular text-ink-3">? : ?</span>
        </li>
      ))}
    </ul>
  )
}

/** Seite 3: die ersten drei Schritte, in dieser Reihenfolge */
function Steps() {
  const steps = [
    ['Team wählen', 'Dann kennt die App deine Spiele.'],
    ['Nach dem Spiel posten', 'Ein Tipp aufs Plus: Resultat, Tore, Foto.'],
    ['Crew einladen', 'Link schicken. Ab dann seht ihr euch gegenseitig.'],
  ]
  return (
    <ol aria-hidden className="flex flex-col gap-5 rounded-lg border border-line p-5">
      {steps.map(([title, text], i) => (
        <li key={title} className="flex gap-4">
          <span aria-hidden className="t-title grid size-10 shrink-0 place-items-center rounded-full bg-ink text-paper tabular">
            {i + 1}
          </span>
          <span className="pt-0.5">
            <span className="t-body-strong block">{title}</span>
            <span className="t-meta block text-ink-2">{text}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

const PAGES: { title: string; lead: string; body: ReactNode }[] = [
  {
    title: 'Deine Freunde spielen überall',
    lead: 'Unihockey, Fussball, Volleyball. Und du weisst nie, wann sie spielen und wie es lief. Genau dafür gibt es Sportwithme.',
    body: <Unknown />,
  },
  {
    title: 'Spielen, posten, hingehen',
    lead: 'Nach dem Spiel postest du dein Resultat, deine Crew sieht es sofort. Im Kalender siehst du, wann alle spielen, und gehst zusammen hin.',
    body: <SampleCard />,
  },
  {
    title: 'In drei Schritten startklar',
    lead: 'Team wählen, nach dem Spiel posten, Crew einladen. Den Rest zeigt dir die App.',
    body: <Steps />,
  },
]

/**
 * Kurze Einführung beim ersten Öffnen und über das Fragezeichen auf Home:
 * wofür die App ist, was sie kann, wie man startet. Drei Seiten zum Wischen.
 */
export function Tour() {
  const { closeTour } = useUi()
  const [page, setPage] = useState(0)
  const strip = useRef<HTMLDivElement>(null)
  const last = page === PAGES.length - 1

  function go(next: number) {
    const el = strip.current
    if (!el) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: next * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
  }

  return (
    <div role="dialog" aria-modal aria-label="Einführung" className="fixed inset-0 z-[60] mx-auto flex max-w-[430px] flex-col bg-paper">
      <div className="flex shrink-0 items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p className="t-title">Sportwithme</p>
        <button type="button" onClick={closeTour} className="t-meta-strong -mr-2 flex h-11 items-center px-2 text-ink-2 active:opacity-60">
          Überspringen
        </button>
      </div>
      <div
        ref={strip}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto"
      >
        {PAGES.map((p, i) => (
          <section
            key={p.title}
            aria-label={`Seite ${i + 1} von ${PAGES.length}`}
            aria-hidden={i !== page}
            className="no-scrollbar flex w-full shrink-0 snap-start flex-col overflow-y-auto px-4 pb-6"
          >
            {/* Bild oben in der freien Fläche, Text unten nahe am Daumen */}
            <div className="flex flex-1 flex-col justify-center py-6">{p.body}</div>
            <div className="min-h-40">
              <h1 className="t-display">{p.title}</h1>
              <p className="t-body mt-2 text-ink-2">{p.lead}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-4 border-t border-line px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        <div role="img" aria-label={`Seite ${page + 1} von ${PAGES.length}`} className="flex gap-1.5">
          {PAGES.map((p, i) => (
            <span key={p.title} className={['h-2 rounded-full transition-all duration-200', i === page ? 'w-6 bg-ink' : 'w-2 bg-line'].join(' ')} />
          ))}
        </div>
        <Button variant="primary" className="ml-auto w-auto! min-w-36" onClick={() => (last ? closeTour() : go(page + 1))}>
          {last ? 'Los geht’s' : 'Weiter'}
        </Button>
      </div>
    </div>
  )
}
