import { useState } from 'react'
import geo from '../data/geo/cantons.json'
import { POINTS } from '../domain/scoring'
import { Button } from '../ui/Button'
import { EmailSignIn } from './SignIn'

/** Gesetzt, sobald jemand die Begrüssung gesehen hat */
export const SKIP_WELCOME = 'sportwithme:welcome'

export function shouldWelcome() {
  return !localStorage.getItem(SKIP_WELCOME) && window.location.pathname === '/'
}

const { minLon, maxLat, k, factor } = geo.projection

// Ein paar Hallen quer durch die Schweiz, die nacheinander einen Stempel bekommen
const PINS: [number, number][] = [
  [47.38, 8.54],
  [46.95, 7.44],
  [47.56, 7.59],
  [46.0, 8.95],
  [46.85, 9.53],
  [47.42, 9.37],
  [46.52, 6.63],
  [47.05, 8.31],
  [46.23, 7.36],
]

const GAINS: [string, number][] = [
  ['Neue Halle', POINTS.newVenue],
  ['Neue Liga', POINTS.newLeague],
  ['Neuer Kanton', POINTS.newCanton],
  ['Neue Sportart', POINTS.newSport],
]

/**
 * Erster Start ohne Konto: worum es geht, dann Mitmachen per E-Mail-Link
 * oder erst die Demo anschauen.
 */
export function Welcome({ onDone }: { onDone(): void }) {
  const [joining, setJoining] = useState(false)

  function browse() {
    localStorage.setItem(SKIP_WELCOME, '1')
    onDone()
  }

  return (
    <div role="dialog" aria-modal aria-labelledby="welcome-title" className="fixed inset-0 z-50 mx-auto flex max-w-[430px] flex-col overflow-y-auto bg-paper">
      <svg viewBox={`0 0 ${geo.width} ${geo.height}`} aria-hidden className="mt-[max(1.5rem,env(safe-area-inset-top))] block w-full shrink-0 px-4">
        {geo.cantons.map((canton) => (
          <path key={canton.id} d={canton.d} className="fill-surface" stroke="var(--color-line)" strokeWidth="0.6" strokeLinejoin="round" />
        ))}
        {PINS.map(([lat, lng], i) => {
          const x = (lng - minLon) * k * factor
          const y = (maxLat - lat) * factor
          return (
            <g key={i} className="welcome-pin" style={{ animationDelay: `${200 + i * 160}ms`, transformOrigin: `${x}px ${y}px` }}>
              <circle cx={x} cy={y} r="9" className="fill-accent opacity-15" />
              <circle cx={x} cy={y} r="3.2" className="fill-accent" stroke="var(--color-paper)" strokeWidth="1" />
            </g>
          )
        })}
      </svg>

      <div className="flex flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
        <h1 id="welcome-title" className="t-display">
          Jede Halle zählt.
        </h1>
        <p className="t-body mt-2 text-ink-2">
          Check an Spielen ein, egal welcher Sport. Sammle Hallen, Ligen, Kantone und Länder, und sieh, wo deine Freunde spielen und zuschauen.
        </p>
        <ul className="mt-5 grid grid-cols-2 gap-2">
          {GAINS.map(([label, points]) => (
            <li key={label} className="flex items-baseline justify-between rounded-md bg-surface px-3 py-2">
              <span className="t-meta">{label}</span>
              <span className="t-body-strong text-accent tabular">+{points}</span>
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-8">
          {joining ? (
            <>
              <h2 className="t-title">Mitmachen</h2>
              <EmailSignIn />
              <button type="button" onClick={() => setJoining(false)} className="t-meta mt-1 h-11 w-full text-ink-2 active:opacity-60">
                Zurück
              </button>
            </>
          ) : (
            <>
              <Button variant="primary" onClick={() => setJoining(true)}>
                Mitmachen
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
