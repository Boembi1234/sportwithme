import { UserPlus } from '@phosphor-icons/react'
import { useState } from 'react'
import { account } from '../data'
import { now } from '../domain/clock'
import { formatDateShort, formatTime } from '../domain/dates'
import { isOver } from '../domain/reports'
import type { User } from '../domain/types'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { MatchRow } from '../ui/MatchRow'
import { Sheet } from '../ui/Sheet'
import { Stat } from '../ui/Stat'
import { friendUrl } from './Account'

const SHOWN = 5

/** Profil eines Freundes: Punkte, Sammlung, Teams, nächste Spiele, letzte Besuche */
export function FriendSheet() {
  const { world } = useAppData()
  const { friendId, closeFriend, openMatch } = useUi()
  const current = friendId ? (world.friends.find((u) => u.id === friendId) ?? null) : null
  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<User | null>(current)
  if (current && current.id !== last?.id) setLast(current)
  const user = current ?? last
  if (!user) return null

  const standing = world.standings.get(user.id)
  const rank = world.ranking.findIndex((s) => s.user.id === user.id) + 1
  const mine = world.standings.get(world.me.id)!
  const teams = world.teams.filter((t) => user.teamIds.includes(t.id))
  const league = new Map(world.leagues.map((l) => [l.id, l.name]))
  const at = now()
  const next = world.matches
    .filter((info) => !isOver(info, at) && (info.friendsPlaying.some((u) => u.id === user.id) || info.friendsGoing.some((u) => u.id === user.id)))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, SHOWN)
  const visits = [...(standing?.checkIns ?? [])]
    .sort((a, b) => b.checkIn.at.localeCompare(a.checkIn.at))
    .slice(0, SHOWN)
    .flatMap(({ checkIn, score }) => {
      const info = world.matchById.get(checkIn.matchId)
      return info ? [{ info, score, at: new Date(checkIn.at) }] : []
    })
  const diff = (standing?.points ?? 0) - mine.points
  const first = user.name.split(' ')[0]

  return (
    <Sheet open={current !== null} onClose={closeFriend} label={`Profil von ${user.name}`}>
      <div className="pb-8">
        <div className="flex items-center gap-4 px-4">
          <Avatar user={user} size={64} />
          <div className="min-w-0">
            <h2 className="t-display truncate">{user.name}</h2>
            <p className="t-meta truncate text-ink-2">{teams.length ? teams.map((t) => [t.name, t.label].filter(Boolean).join(' ')).join(', ') : 'Schaut zu, spielt in keinem Team'}</p>
          </div>
        </div>
        <dl className="mt-6 flex gap-4 px-4">
          <Stat label="Punkte" value={standing?.points ?? 0} />
          <Stat label="Spiele" value={standing?.checkIns.length ?? 0} />
          <Stat label="Hallen" value={standing?.collection.venues.size ?? 0} />
          <Stat label="Kantone" value={standing?.collection.cantons.size ?? 0} />
        </dl>
        <p className="t-meta mt-3 px-4 text-ink-2">
          {rank}. in deiner Crew.{' '}
          {diff === 0 ? 'Ihr habt gleich viele Punkte.' : diff > 0 ? `${diff} Punkte vor dir.` : `${-diff} Punkte hinter dir.`}
        </p>

        {teams.length > 0 && (
          <>
            <h3 className="t-title mt-8 px-4">Spielt bei</h3>
            <ul className="mt-1 px-4">
              {teams.map((team) => (
                <li key={team.id} className="border-b border-line py-3">
                  <span className="t-body-strong block">{[team.name, team.label].filter(Boolean).join(' ')}</span>
                  <span className="t-meta block text-ink-2">{league.get(team.leagueId)}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <h3 className="t-title mt-8 px-4">Nächste Spiele</h3>
        {next.length === 0 ? (
          <p className="t-meta mt-1 px-4 text-ink-2">{first} hat nichts vorgemerkt und kein Spiel im Kalender.</p>
        ) : (
          next.map((info) => (
            <MatchRow
              key={info.match.id}
              info={info}
              showDate
              onSelect={() => {
                closeFriend()
                openMatch(info.match.id)
              }}
            />
          ))
        )}

        <h3 className="t-title mt-8 px-4">Zuletzt besucht</h3>
        {visits.length === 0 ? (
          <p className="t-meta mt-1 px-4 text-ink-2">{first} hat noch an keinem Spiel eingecheckt.</p>
        ) : (
          <ul className="mt-1 px-4">
            {visits.map(({ info, score, at }) => (
              <li key={info.match.id} className="flex items-center gap-3 border-b border-line py-3">
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block truncate">
                    {info.venue.name}, {info.venue.city}
                  </span>
                  <span className="t-meta block truncate text-ink-2">
                    {info.home.name} gegen {info.away.name}, {formatDateShort(at)}, {formatTime(at)}
                  </span>
                </span>
                {score.total > 0 && <span className="t-body-strong tabular">+{score.total}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}

/** Alle Freunde und der Link, über den weitere dazukommen */
export function FriendsSheet() {
  const { world } = useAppData()
  const { friendsOpen, closeFriends, openFriend, openAccount } = useUi()
  const [note, setNote] = useState('')
  const friends = [...world.friends].sort((a, b) => a.name.localeCompare(b.name, 'de'))

  async function share() {
    const url = friendUrl(account!.id)
    const text = 'Komm in meine Crew auf Sportwithme, dann sehen wir, wo wir spielen und zuschauen:'
    try {
      if (navigator.share) return void (await navigator.share({ text, url }))
    } catch {
      return
    }
    const copied = await navigator.clipboard?.writeText(`${text} ${url}`).then(() => true, () => false)
    setNote(copied ? 'Link kopiert.' : url)
  }

  return (
    <Sheet open={friendsOpen} onClose={closeFriends} label="Deine Crew">
      <div className="px-4 pb-8">
        <h2 className="t-display">Deine Crew</h2>
        <p className="t-meta mt-1 text-ink-2">
          {account
            ? 'Schick deinen Link. Wer ihn öffnet, kann dich hinzufügen, und ihr seht gegenseitig, wo ihr spielt und zuschaut.'
            : 'Das sind Beispielfreunde der Demo. Mit einem Konto lädst du deine eigenen Freunde ein.'}
        </p>
        {account ? (
          <Button variant="primary" className="mt-4" icon={<UserPlus size={20} aria-hidden />} onClick={share}>
            Freunde einladen
          </Button>
        ) : (
          <Button
            variant="primary"
            className="mt-4"
            onClick={() => {
              closeFriends()
              openAccount()
            }}
          >
            Anmelden oder Konto erstellen
          </Button>
        )}
        {note && (
          <p role="status" className="t-meta mt-2 break-all text-ink-2">
            {note}
          </p>
        )}
        <ul className="mt-6">
          {friends.map((user) => (
            <li key={user.id}>
              <button
                type="button"
                className="flex min-h-14 w-full items-center gap-3 border-b border-line py-2 text-left active:bg-surface"
                onClick={() => {
                  closeFriends()
                  openFriend(user.id)
                }}
              >
                <Avatar user={user} />
                <span className="t-body-strong min-w-0 flex-1 truncate">{user.name}</span>
                <span className="t-meta tabular text-ink-2">{world.standings.get(user.id)?.points ?? 0} Punkte</span>
              </button>
            </li>
          ))}
        </ul>
        {friends.length === 0 && <p className="t-meta mt-4 text-ink-2">Noch niemand in deiner Crew.</p>}
      </div>
    </Sheet>
  )
}
