import { Check, MapPin, X } from '@phosphor-icons/react'
import { useRef, useState, type ReactNode } from 'react'
import type { Badge } from '../domain/badges'
import { SPORT_LABEL, type Sport, type User } from '../domain/types'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { BadgeGrid } from '../ui/BadgeGrid'
import { Button } from '../ui/Button'
import { SportIcon } from '../ui/SportIcon'
import { SwissMap } from '../ui/SwissMap'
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

/** Spiele in der Nähe, auch Amateurligen, mit Distanz */
function Nearby() {
  const games: { sport: Sport; when: string; home: string; away: string; league: string; km: string }[] = [
    { sport: 'unihockey', when: 'Heute, 19:30', home: 'UHC Pfannenstiel Egg', away: 'Zürisee Unihockey', league: '2. Liga', km: '1,2 km' },
    { sport: 'fussball', when: 'Sa, 16:00', home: 'FC Wettswil-Bonstetten', away: 'SV Höngg', league: '2. Liga', km: '3,8 km' },
    { sport: 'volleyball', when: 'So, 14:00', home: 'Volley Küsnacht', away: 'VBC Zürich', league: '3. Liga', km: '5,1 km' },
  ]
  return (
    <ul aria-hidden className="rounded-lg border border-line">
      {games.map((g, i) => (
        <li key={g.home} className={['flex items-start gap-3 px-4 py-3', i > 0 ? 'border-t border-line' : ''].join(' ')}>
          <SportIcon sport={g.sport} size={20} aria-hidden className="mt-0.5 shrink-0 text-ink-2" />
          <span className="min-w-0 flex-1">
            <span className="t-meta block text-ink-2">
              {g.when}, {SPORT_LABEL[g.sport]} {g.league}
            </span>
            <span className="t-body-strong block truncate">{g.home}</span>
            <span className="t-body-strong block truncate">{g.away}</span>
          </span>
          <span className="t-meta-strong flex shrink-0 items-center gap-1 pt-0.5">
            <MapPin size={16} weight="fill" className="text-accent" />
            {g.km}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Einladung zum eigenen Spiel: wer zusagt, wer noch offen ist, wer nicht kann */
function Coming() {
  const people: { user: User; mark: 'yes' | 'no' | null }[] = [
    { user: { id: 'lena', name: 'Lena' } as User, mark: 'yes' },
    { user: { id: 'tim', name: 'Tim' } as User, mark: 'yes' },
    { user: { id: 'sara', name: 'Sara' } as User, mark: 'yes' },
    { user: { id: 'jonas', name: 'Jonas' } as User, mark: null },
    { user: { id: 'nina', name: 'Nina' } as User, mark: 'no' },
  ]
  return (
    <div aria-hidden className="rounded-lg border border-line p-4">
      <p className="t-meta text-ink-2">Du spielst, Sa, 16:00</p>
      <p className="t-body-strong">UHC Pfannenstiel Egg</p>
      <p className="t-body-strong">Zürisee Unihockey</p>
      <ul className="mt-4 flex gap-2">
        {people.map(({ user, mark }) => (
          <li key={user.id} className="flex w-12 flex-col items-center">
            <span className="relative">
              <span className={mark === 'no' ? 'block opacity-40' : 'block'}>
                <Avatar user={user} link={false} />
              </span>
              {mark && (
                <span className={['absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full text-paper ring-2 ring-paper', mark === 'yes' ? 'bg-fan' : 'bg-ink-3'].join(' ')}>
                  {mark === 'yes' ? <Check size={10} weight="bold" /> : <X size={10} weight="bold" />}
                </span>
              )}
            </span>
            <span className={['t-caption mt-1', mark === 'no' ? 'text-ink-3' : 'text-ink-2'].join(' ')}>{user.name}</span>
          </li>
        ))}
      </ul>
      <p className="t-meta-strong mt-3">3 von 5 kommen schauen</p>
    </div>
  )
}

const SAMPLE_BADGES: Badge[] = [
  { id: 'support', title: 'Fanblock', description: '', icon: 'hands', progress: 5, target: 5, earned: true },
  { id: 'regular', title: 'Stammgast', description: '', icon: 'heart', progress: 3, target: 3, earned: true },
  { id: 'sports', title: 'Allrounder', description: '', icon: 'medal', progress: 5, target: 5, earned: true },
  { id: 'triple', title: 'Dreierpack', description: '', icon: 'lightning', progress: 2, target: 3, earned: false },
]

/** Sammlung: Kantone auf der Karte, darunter Badges */
function Collect() {
  return (
    <div aria-hidden className="rounded-lg border border-line px-2 pb-4 pt-4">
      <div className="mx-auto max-w-60">
        <SwissMap unlocked={new Set(['ZH', 'BE', 'LU', 'SG'])} />
      </div>
      <div className="mt-4">
        <BadgeGrid badges={SAMPLE_BADGES} />
      </div>
    </div>
  )
}

/** Letzte Seite: die ersten drei Schritte, in dieser Reihenfolge */
function Steps() {
  const steps = [
    ['Team wählen', 'Dann kennt die App deine Spiele.'],
    ['Nach dem Spiel posten', 'Ein Tipp aufs Plus: Resultat, Tore, Foto.'],
    ['Freunde einladen', 'Link schicken. Ab dann seht ihr euch gegenseitig.'],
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
    title: 'Spielen und posten',
    lead: 'Nach dem Spiel postest du dein Resultat. Deine Freunde sehen es sofort, applaudieren und kommentieren.',
    body: <SampleCard />,
  },
  {
    title: 'Spiele in deiner Nähe',
    lead: 'Auch Amateurligen. Auf der Karte und im Kalender siehst du, wo heute und am Wochenende gespielt wird.',
    body: <Nearby />,
  },
  {
    title: 'Vernetzen und einladen',
    lead: 'Folge Freunden und Teamkollegen. Lade sie mit einem Tipp an ein Spiel ein und sieh, wer kommt.',
    body: <Coming />,
  },
  {
    title: 'Sammeln',
    lead: 'Jedes Spiel zählt: Hallen, Ligen, Sportarten und Kantone. Dafür gibt es Badges.',
    body: <Collect />,
  },
  {
    title: 'In drei Schritten startklar',
    lead: 'Team wählen, nach dem Spiel posten, Freunde einladen. Den Rest zeigt dir die App.',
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
