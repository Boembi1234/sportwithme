import { CaretDown } from '@phosphor-icons/react'
import { useState } from 'react'
import { diffDays, formatDateShort, formatTime } from '../domain/dates'
import { friendLine, type FriendGame } from '../domain/friendGames'
import { useUi } from '../state/Ui'
import { AvatarStack } from './Avatar'

/** Zugeklappt nur die nächsten zwei, sonst verdrängt die Liste die Resultate */
const FEW = 2
const MANY = 10

function when(start: Date, today: Date) {
  const days = diffDays(start, today)
  return `${days === 0 ? 'Heute' : days === 1 ? 'Morgen' : formatDateShort(start)}, ${formatTime(start)}`
}

/** Die nächsten Spiele der Freunde in Home, zum Aufklappen */
export function FriendGames({ games, today }: { games: FriendGame[]; today: Date }) {
  const { openMatch } = useUi()
  const [open, setOpen] = useState(false)
  const shown = games.slice(0, open ? MANY : FEW)
  const more = Math.min(games.length, MANY) - FEW
  return (
    <div className="card mx-4 mt-2 overflow-hidden">
      <ul id="freunde-spiele" className="divide-y divide-line">
        {shown.map((game) => (
          <li key={game.info.match.id}>
            <button type="button" onClick={() => openMatch(game.info.match.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface">
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block truncate">{friendLine(game)}</span>
                <span className="t-meta block text-ink-2">{when(game.info.start, today)}</span>
                <span className="t-meta block truncate text-ink-2">
                  {game.info.home.name} gegen {game.info.away.name}
                </span>
              </span>
              <AvatarStack people={[...game.playing.map((user) => ({ user, playing: true })), ...game.watching.map((user) => ({ user, playing: false }))]} />
            </button>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls="freunde-spiele"
          onClick={() => setOpen((o) => !o)}
          className="t-meta-strong flex h-11 w-full items-center justify-center gap-1 border-t border-line active:bg-surface"
        >
          {open ? 'Weniger zeigen' : more === 1 ? 'Noch 1 Spiel' : `${more} weitere zeigen`}
          <CaretDown size={16} aria-hidden className={open ? 'rotate-180' : ''} />
        </button>
      )}
    </div>
  )
}
