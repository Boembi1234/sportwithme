import { Check, MagnifyingGlass, UserPlus, UsersThree } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { dataSource } from '../data'
import type { SearchHit } from '../domain/types'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Suggestions } from '../ui/People'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'
import { TeamBadge } from '../ui/TeamBadge'

const STATUS: Record<SearchHit['status'], string> = {
  friend: 'Befreundet',
  requested: 'Angefragt',
  incoming: 'Hat dich angefragt',
  member: 'Dein Team',
  none: '',
}

/** Suche nach Personen, Teams und Vereinen; Personen lassen sich anfragen */
function SearchBody({ onClose }: { onClose(): void }) {
  const { world, requestFriend, answerFriend } = useAppData()
  const { openTeam, openFriend, openTeamFlow } = useUi()
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  // Das Sheet setzt den Fokus erst auf «Schliessen»; danach ins Suchfeld
  useEffect(() => {
    const id = window.setTimeout(() => input.current?.focus(), 350)
    return () => window.clearTimeout(id)
  }, [])
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return setHits(null)
    let current = true
    const timer = window.setTimeout(() => {
      dataSource.search(q).then(
        (found) => current && setHits(found),
        () => current && setHits([]),
      )
    }, 250)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [query, world])

  const people = hits?.filter((h) => h.kind === 'person') ?? []
  const teams = hits?.filter((h) => h.kind !== 'person') ?? []

  const open = (userId: string) => {
    onClose()
    openFriend(userId)
  }
  const statusOf = (hit: SearchHit) => STATUS[hit.status] || (world.friends.some((u) => u.id === hit.id && u.followed) ? 'Du folgst' : '')

  async function add(hit: SearchHit) {
    setBusy(hit.id)
    try {
      if (hit.status === 'incoming') await answerFriend(hit.id, true)
      else await requestFriend(hit.id)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="px-4 pb-8">
      <label className="flex h-12 items-center gap-2 rounded-md bg-surface px-3 focus-within:ring-2 focus-within:ring-ink">
        <MagnifyingGlass size={20} aria-hidden className="shrink-0 text-ink-2" />
        <input
          ref={input}
          autoFocus
          type="search"
          aria-label="Personen, Teams und Vereine suchen"
          placeholder="Personen, Teams, Vereine"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="t-body min-w-0 flex-1 bg-transparent outline-none"
        />
      </label>

      {hits === null && <Suggestions onOpen={(user) => open(user.id)} empty={<p className="t-meta mt-4 text-ink-2">Mindestens zwei Buchstaben.</p>} />}
      {hits !== null && hits.length === 0 && (
        <div className="mt-6">
          <p className="t-body">Nichts gefunden zu «{query.trim()}».</p>
          <button type="button" onClick={() => { onClose(); openTeamFlow({ teamId: null, create: query.trim() }) }} className="t-body-strong mt-2 h-11">
            Team fehlt? Neu anlegen
          </button>
        </div>
      )}

      {people.length > 0 && (
        <>
          <h3 className="t-title mt-6">Personen</h3>
          <ul className="mt-1">
            {people.map((hit) => (
              <li key={hit.id} className="flex min-h-14 items-center gap-3 py-2">
                <button type="button" onClick={() => open(hit.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left active:opacity-70">
                <span aria-hidden className="t-caption grid size-9 shrink-0 place-items-center rounded-full bg-surface font-semibold">
                  {hit.title
                    .split(/\s+/)
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block truncate">{hit.title}</span>
                  {statusOf(hit) && <span className="t-meta block text-ink-2">{statusOf(hit)}</span>}
                </span>
                </button>
                {hit.status === 'friend' ? (
                  null
                ) : hit.status === 'requested' ? (
                  <span className="t-meta flex items-center gap-1 text-ink-2">
                    <Check size={16} aria-hidden /> Angefragt
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy === hit.id}
                    onClick={() => add(hit)}
                    className="t-meta-strong flex h-9 items-center gap-1 rounded-full bg-ink px-3 text-paper disabled:bg-line"
                  >
                    <UserPlus size={16} aria-hidden />
                    {hit.status === 'incoming' ? 'Annehmen' : 'Hinzufügen'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {teams.length > 0 && (
        <>
          <h3 className="t-title mt-6">Teams und Vereine</h3>
          <ul className="mt-1">
            {teams.map((hit) => (
              <li key={`${hit.kind}-${hit.id}`}>
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    if (hit.kind === 'team') openTeam(hit.id)
                    else openTeamFlow({ teamId: null })
                  }}
                  className="flex min-h-14 w-full items-center gap-3 py-2 text-left active:bg-surface"
                >
                  {hit.kind === 'club' ? (
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-md bg-surface">
                      <UsersThree size={20} />
                    </span>
                  ) : (
                    <TeamBadge name={hit.title} muted={hit.status !== 'member'} />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="t-body-strong block truncate">{hit.title}</span>
                    <span className="t-meta flex items-center gap-1 truncate text-ink-2">
                      {hit.sport && <SportIcon sport={hit.sport} size={16} aria-hidden className="shrink-0" />}
                      {[hit.kind === 'club' ? 'Verein' : '', hit.subtitle, STATUS[hit.status]].filter(Boolean).join(', ')}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

export function SearchSheet() {
  const { searchOpen, closeSearch } = useUi()
  if (!searchOpen) return null
  return (
    <Sheet open onClose={closeSearch} label="Suchen">
      <SearchBody onClose={closeSearch} />
    </Sheet>
  )
}
