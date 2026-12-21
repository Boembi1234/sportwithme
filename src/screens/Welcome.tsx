import { useState } from 'react'
import { Art } from '../ui/Art'
import { Button } from '../ui/Button'
import { EmailSignIn } from './SignIn'

/** Gesetzt, sobald jemand die Begrüssung gesehen hat */
export const SKIP_WELCOME = 'sportwithme:welcome'

export function shouldWelcome() {
  return !localStorage.getItem(SKIP_WELCOME) && window.location.pathname === '/'
}

/**
 * Erster Start ohne Konto, nach der Einführung: Mitmachen per E-Mail-Link,
 * Anmelden mit bestehendem Konto oder erst die Demo anschauen. Die
 * Beispielkarte steht schon in der Einführung.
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
          Mach mit
        </h1>
        <p className="t-body mt-2 text-ink-2">
          Mit Konto siehst du deine echten Freunde und ihre Spiele. Ohne Konto schaust du dich zuerst mit Beispielfreunden um.
        </p>

        <div className="flex min-h-48 flex-1 items-center justify-center py-6">
          <Art name="welcome" className="max-h-72 w-auto" />
        </div>

        <div className="pt-2">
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
