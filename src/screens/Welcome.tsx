import { ChatCircle, TShirt } from '@phosphor-icons/react'
import { useState } from 'react'
import type { Venue } from '../domain/types'
import { Button } from '../ui/Button'
import { VenueMap } from '../ui/VenueMap'
import { EmailSignIn } from './SignIn'

/** Gesetzt, sobald jemand die Begrüssung gesehen hat */
export const SKIP_WELCOME = 'sportwithme:welcome'

export function shouldWelcome() {
  return !localStorage.getItem(SKIP_WELCOME) && window.location.pathname === '/'
}

const SAMPLE_VENUE: Venue = { id: 'sample', name: 'Sporthalle Farlifang', city: 'Zumikon', canton: 'ZH', kind: 'halle', lat: 47.331, lng: 8.623 }

/** Beispiel einer Resultat-Karte, wie sie im Feed erscheint */
function SampleCard() {
  return (
    <figure aria-label="Beispiel: Lena hat mit UHC Pfannenstiel Egg 7:3 gewonnen und zwei Tore geschossen" className="overflow-hidden rounded-lg border border-line">
      <VenueMap venue={SAMPLE_VENUE} flush>
        <span className="pointer-events-none absolute inset-x-0 bottom-0 block bg-gradient-to-t from-win from-45% via-win/80 via-75% to-transparent px-4 pb-3 pt-10 text-paper">
          <span className="t-caption mb-1 inline-flex h-6 items-center rounded-sm bg-paper px-2 font-semibold text-ink">Sieg</span>
          <span className="t-title flex justify-between">
            <span>UHC Pfannenstiel Egg</span>
            <span className="tabular">7</span>
          </span>
          <span className="t-title flex justify-between opacity-75">
            <span>Zürisee Unihockey</span>
            <span className="tabular">3</span>
          </span>
        </span>
      </VenueMap>
      <figcaption className="px-4 py-3" aria-hidden>
        <p className="flex items-center gap-2">
          <span className="relative">
            <span className="t-caption grid size-8 place-items-center rounded-full bg-surface font-semibold">LM</span>
            <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-win text-paper ring-2 ring-paper">
              <TShirt size={9} weight="fill" />
            </span>
          </span>
          <span className="t-body-strong">Lena</span>
          <span className="t-meta text-ink-2">2 Tore, 1 Assist</span>
        </p>
        <p className="t-meta mt-2 flex items-center gap-2 text-ink-2">
          <ChatCircle size={16} />
          Tim: Das dritte Drittel war unser bestes.
        </p>
      </figcaption>
    </figure>
  )
}

/**
 * Erster Start ohne Konto: worum es geht, dann Mitmachen per E-Mail-Link,
 * Anmelden mit bestehendem Konto oder erst die Demo anschauen.
 */
export function Welcome({ onDone }: { onDone(): void }) {
  const [joining, setJoining] = useState<'link' | 'password' | null>(null)

  function browse() {
    localStorage.setItem(SKIP_WELCOME, '1')
    onDone()
  }

  return (
    <div role="dialog" aria-modal aria-labelledby="welcome-title" className="fixed inset-0 z-50 mx-auto flex max-w-[430px] flex-col overflow-y-auto bg-paper">
      <div className="flex flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
        <p className="t-title">Sportwithme</p>
        <h1 id="welcome-title" className="t-display mt-6">
          Sieh, wann deine Freunde spielen und wie es lief
        </h1>
        <p className="t-body mt-2 text-ink-2">
          Poste dein Resultat nach dem Spiel und kündige an, wann du spielst. Deine Crew schaut zu, feuert an und kommentiert.
        </p>
        <div className="mt-5">
          <SampleCard />
        </div>

        <div className="mt-auto pt-8">
          {joining ? (
            <>
              <h2 className="t-title">{joining === 'password' ? 'Anmelden' : 'Mitmachen'}</h2>
              <EmailSignIn key={joining} start={joining} />
              <button type="button" onClick={() => setJoining(null)} className="t-meta mt-1 h-11 w-full text-ink-2 active:opacity-60">
                Zurück
              </button>
            </>
          ) : (
            <>
              <Button variant="primary" onClick={() => setJoining('link')}>
                Mitmachen
              </Button>
              <Button className="mt-2" onClick={() => setJoining('password')}>
                Anmelden
              </Button>
              <button type="button" onClick={browse} className="t-meta mt-1 h-11 w-full text-ink-2 active:opacity-60">
                Erst mal umschauen, mit Beispielfreunden
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
