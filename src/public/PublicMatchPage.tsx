import { CalendarBlank, MapPin } from '@phosphor-icons/react'
import { useState } from 'react'
import { formatDateLong, formatTime } from '../domain/dates'
import { regionLabel } from '../domain/regions'
import { EmailSignIn, here } from '../screens/SignIn'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'
import { VenueMap } from '../ui/VenueMap'
import { SKIP_WELCOME } from '../screens/Welcome'
import type { PublicMatch } from './load'

/**
 * Geteilter Spiel-Link ohne Konto. Zeigt das Spiel so, wie es im Feed
 * aussieht, und führt zum Mitmachen. Namen von Leuten gibt es hier nicht,
 * nur Anzahlen.
 */
export function PublicMatchPage({ match }: { match: PublicMatch }) {
  const [joining, setJoining] = useState(false)
  const over = match.result !== null || match.start.getTime() < Date.now() - 3 * 3600_000
  const r = match.result
  const crowd = over
    ? match.checkedIn > 0 && `${match.checkedIn} ${match.checkedIn === 1 ? 'Person war' : 'Leute waren'} dort`
    : match.going > 0 && `${match.going} ${match.going === 1 ? 'Person geht' : 'Leute gehen'} hin`

  function browse() {
    localStorage.setItem(SKIP_WELCOME, '1')
    window.location.replace('/')
  }

  return (
    <div className="mx-auto flex h-full max-w-[430px] flex-col bg-paper">
      <header className="flex h-14 shrink-0 items-center justify-between px-4">
        <span className="t-title">Sportwithme</span>
        <button type="button" onClick={() => setJoining(true)} className="t-body-strong -mr-2 h-11 px-2 active:opacity-60">
          Anmelden
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto pb-6">
        <VenueMap venue={match.venue} flush>
          <span className={['absolute inset-x-0 bottom-0 bg-gradient-to-t to-transparent px-4 pb-4 pt-10 text-paper', over ? 'from-ink/85 via-ink/55' : 'from-fan via-fan/80'].join(' ')}>
            <span className="t-meta-strong block">{over ? (r ? `Schlussresultat${r.note ? ` ${r.note}` : ''}` : 'Gespielt') : `${formatDateLong(match.start)}, ${formatTime(match.start)}`}</span>
            {[
              [match.home, r?.home, r?.away],
              [match.away, r?.away, r?.home],
            ].map(([team, score, other]) => (
              <span key={String(team)} className={['mt-1 flex items-baseline justify-between gap-3', score !== undefined && other !== undefined && Number(score) < Number(other) ? 'opacity-75' : ''].join(' ')}>
                <span className="t-display min-w-0 truncate">{team}</span>
                {score !== undefined && <span className="t-display tabular">{score}</span>}
              </span>
            ))}
          </span>
        </VenueMap>

        <ul className="mt-4 px-4">
          <li className="flex items-center gap-3 py-2">
            <CalendarBlank size={24} aria-hidden className="shrink-0" />
            <span className="t-body">
              {formatDateLong(match.start)}, {formatTime(match.start)}
            </span>
          </li>
          <li className="flex items-center gap-3 py-2">
            <MapPin size={24} aria-hidden className="shrink-0" />
            <span className="t-body min-w-0">
              {[match.venue.name, match.venue.city].filter(Boolean).join(', ')}
              <span className="t-meta block text-ink-2">{regionLabel(match.venue)}</span>
            </span>
          </li>
          <li className="flex items-center gap-3 py-2">
            <SportIcon sport={match.sport} size={24} className="shrink-0" />
            <span className="t-body">{match.league}</span>
          </li>
        </ul>
        {crowd && <p className="t-body-strong mx-4 mt-2 rounded-md bg-fan/10 px-3 py-2 text-fan">{crowd}</p>}

        <p className="t-meta mx-4 mt-8 text-ink-2">
          Auf Sportwithme siehst du, wann deine Freunde spielen und wie es lief. Und du sammelst die Hallen, in denen du schon warst.
        </p>
      </main>

      <footer className="shrink-0 border-t border-line bg-paper px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <Button variant="primary" onClick={() => setJoining(true)}>
          Mitmachen
        </Button>
        <button type="button" onClick={browse} className="t-meta mt-1 h-11 w-full text-ink-2 active:opacity-60">
          Erst mal umschauen
        </button>
      </footer>

      <Sheet open={joining} onClose={() => setJoining(false)} label="Mitmachen">
        <div className="px-4 pb-8">
          <h2 className="t-display">Mitmachen</h2>
          <p className="t-meta mt-1 text-ink-2">
            {match.home} gegen {match.away}: Nach der Anmeldung landest du wieder bei diesem Spiel.
          </p>
          <EmailSignIn redirect={here()} />
        </div>
      </Sheet>
    </div>
  )
}
