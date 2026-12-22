import { Question, X } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { Art } from '../ui/Art'
import { EmailSignIn } from './SignIn'

const PREVIEW: { src: string; title: string; lead: string; alt: string }[] = [
  {
    src: '/vorschau/home.webp',
    title: 'Home',
    lead: 'Einladungen, offene Resultate und wann deine Freunde als Nächstes spielen.',
    alt: 'Startseite mit Einladungen, einem offenen Resultat und dem Kalender der Freunde',
  },
  {
    src: '/vorschau/fanzone.webp',
    title: 'Spiele',
    lead: 'Kalender und Karte mit den Spielen deiner Freunde und Spielen in deiner Nähe.',
    alt: 'Kalender mit markierten Spieltagen, darunter die Spiele im Dezember',
  },
  {
    src: '/vorschau/sammlung.webp',
    title: 'Sammlung',
    lead: 'Jedes besuchte Spiel zählt: Hallen, Regionen und Ziele.',
    alt: 'Sammlung mit Spielen, Hallen, Punkten und nächsten Zielen',
  },
  {
    src: '/vorschau/profil.webp',
    title: 'Profil',
    lead: 'Deine Saison mit Siegen, Toren und deinem Team.',
    alt: 'Spielerprofil mit Team und Saisonstatistik',
  },
]

/**
 * Einstieg ohne Konto: nur Anmelden oder Konto erstellen. Wie die App mit
 * Inhalt aussieht, zeigen Bilder mit Beispieldaten hinter dem Fragezeichen.
 */
export function Welcome({ notice }: { notice?: string }) {
  const [preview, setPreview] = useState(false)

  return (
    <div className="mx-auto flex min-h-full max-w-[430px] flex-col bg-paper">
      <div className="flex flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <p className="t-title">Sportwithme</p>
          <button
            type="button"
            aria-label="So sieht die App aus"
            onClick={() => setPreview(true)}
            className="-mr-2 grid size-11 place-items-center rounded-full active:bg-surface"
          >
            <Question size={24} aria-hidden />
          </button>
        </div>
        <h1 className="t-display mt-4">Sieh, wann deine Freunde spielen</h1>
        <p className="t-body mt-2 text-ink-2">Verbinde dein Team, lade Freunde ein und schau dir ihre Spiele an.</p>
        {notice && (
          <p role="status" className="t-meta mt-4 rounded-md bg-surface p-3">
            {notice}
          </p>
        )}

        <div className="flex min-h-0 flex-1 items-center justify-center py-2">
          <Art name="welcome" className="max-h-44 w-auto" />
        </div>

        <EmailSignIn />
      </div>
      {preview && <Preview onClose={() => setPreview(false)} />}
    </div>
  )
}

/** Bilder der App mit Beispieldaten, zum Wischen */
function Preview({ onClose }: { onClose(): void }) {
  const [page, setPage] = useState(0)
  const strip = useRef<HTMLDivElement>(null)

  return (
    <div role="dialog" aria-modal aria-labelledby="preview-title" className="fixed inset-0 z-50 mx-auto flex max-w-[430px] flex-col bg-ground">
      <div className="flex shrink-0 items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <h2 id="preview-title" className="t-title">
          So sieht Sportwithme aus
        </h2>
        <button type="button" aria-label="Schliessen" onClick={onClose} className="-mr-2 grid size-11 place-items-center rounded-full active:bg-surface">
          <X size={24} aria-hidden />
        </button>
      </div>
      <p className="t-meta px-4 text-ink-2">Mit Beispieldaten. Mit deinem Konto siehst du deine echten Freunde und Spiele.</p>
      <div
        ref={strip}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto"
      >
        {PREVIEW.map((p, i) => (
          <section
            key={p.src}
            aria-label={`Bild ${i + 1} von ${PREVIEW.length}`}
            className="flex w-full shrink-0 snap-start flex-col px-4 pb-4 pt-4"
          >
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <img src={p.src} alt={p.alt} className="max-h-full w-auto rounded-lg border border-line bg-paper" />
            </div>
            <p className="t-title mt-4">{p.title}</p>
            <p className="t-body mt-1 min-h-12 text-ink-2">{p.lead}</p>
          </section>
        ))}
      </div>
      <div className="flex shrink-0 justify-center gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]" aria-hidden>
        {PREVIEW.map((p, i) => (
          <span key={p.src} className={`h-2 rounded-full transition-all ${i === page ? 'w-5 bg-ink' : 'w-2 bg-line'}`} />
        ))}
      </div>
    </div>
  )
}
