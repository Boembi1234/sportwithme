import { useRef, useState } from 'react'
import { useUi } from '../state/Ui'
import { Art, type ArtName } from '../ui/Art'
import { Button } from '../ui/Button'

const PAGES: { title: string; lead: string; art: ArtName }[] = [
  {
    title: 'Deine Freunde spielen überall',
    lead: 'Unihockey, Fussball, Volleyball. Und du weisst nie, wann sie spielen und wie es lief. Genau dafür gibt es Sportwithme.',
    art: 'tour-freunde',
  },
  {
    title: 'Spielen und posten',
    lead: 'Nach dem Spiel postest du dein Resultat. Deine Freunde sehen es sofort, applaudieren und kommentieren.',
    art: 'tour-posten',
  },
  {
    title: 'Spiele in deiner Nähe',
    lead: 'Auch Amateurligen. Auf der Karte und im Kalender siehst du, wo heute und am Wochenende gespielt wird.',
    art: 'tour-naehe',
  },
  {
    title: 'Vernetzen und einladen',
    lead: 'Folge Freunden und Teamkollegen. Lade sie mit einem Tipp an ein Spiel ein und sieh, wer kommt.',
    art: 'tour-einladen',
  },
  {
    title: 'Sammeln',
    lead: 'Jedes Spiel zählt: Hallen, Ligen, Sportarten und Kantone. Dafür gibt es Badges.',
    art: 'tour-sammeln',
  },
  {
    title: 'In drei Schritten startklar',
    lead: 'Team wählen, nach dem Spiel posten, Freunde einladen. Den Rest zeigt dir die App.',
    art: 'tour-start',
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
            <div className="flex min-h-0 flex-1 flex-col justify-center py-6">
              <Art name={p.art} className="max-h-full w-full max-w-80" />
            </div>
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
