import { useMemo, useState } from 'react'
import { now } from '../domain/clock'
import { addDays, dayKey, formatDateShort, formatDayHeading, formatTime, startOfDay } from '../domain/dates'
import type { ScoreKey } from '../domain/scoring'
import type { User } from '../domain/types'
import type { FeedItem, MatchInfo } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { BonusTag } from '../ui/BonusTag'
import { Chip } from '../ui/Chip'
import { MatchRow } from '../ui/MatchRow'
import { scoreLabel } from '../ui/ScoreBreakdown'
import { DayHeading, Screen } from '../ui/Screen'
import { SportIcon } from '../ui/SportIcon'

type View = 'activity' | 'upcoming'

const BONUS_KEYS: ScoreKey[] = ['newVenue', 'newLeague', 'newCanton', 'newSport']
const DAYS_AHEAD = 14

function join(parts: string[]) {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}`
}

const firstName = (user: User) => user.name.split(' ')[0]

/** "Sara spielte. Mit dir und Nina." */
function context(item: FeedItem, me: User): string {
  const parts: string[] = []
  const players = item.info.friendsPlaying.filter((u) => u.id !== item.user.id).map(firstName)
  if (players.length > 0) parts.push(`${join(players)} ${players.length === 1 ? 'spielte' : 'spielten'}.`)
  const others = item.companions.filter((u) => u.id !== me.id).map(firstName)
  const withMe = item.companions.some((u) => u.id === me.id)
  if (withMe || others.length > 0) parts.push(`Mit ${join([...(withMe ? ['dir'] : []), ...others])}.`)
  return parts.join(' ')
}

function Post({ item, me, onOpen }: { item: FeedItem; me: User; onOpen(): void }) {
  const isMe = item.user.id === me.id
  const note = context(item, me)
  const { info, score } = item
  const result = info.match.result
  const bonuses = score.lines.filter((l) => BONUS_KEYS.includes(l.key))

  return (
    <li className="relative after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-line last:after:hidden">
      <button type="button" onClick={onOpen} className="block w-full px-4 py-4 text-left active:bg-surface">
        <span className="flex items-center gap-3">
          <Avatar user={item.user} />
          <span className="min-w-0 flex-1">
            <span className="t-body-strong block truncate">{isMe ? 'Du' : item.user.name}</span>
            <span className="t-meta block text-ink-2">
              {formatDateShort(item.at)}, {formatTime(item.at)}
            </span>
          </span>
          {score.total > 0 && (
            <span className={['t-title tabular', isMe ? 'text-accent' : ''].join(' ')}>+{score.total}</span>
          )}
        </span>

        <span className="mt-3 block">
          <span className="t-body-strong flex justify-between gap-4">
            <span className="truncate">{info.home.name}</span>
            {result && <span className="tabular">{result.home}</span>}
          </span>
          <span className="t-body-strong flex justify-between gap-4">
            <span className="truncate">{info.away.name}</span>
            {result && <span className="tabular">{result.away}</span>}
          </span>
          <span className="t-meta mt-1 flex items-center gap-2 text-ink-2">
            <SportIcon sport={info.sport} size={20} aria-hidden className="shrink-0" />
            <span className="truncate">
              {info.venue.name}, {info.league.name}
            </span>
          </span>
        </span>

        {note && <span className="t-meta mt-2 block">{note}</span>}

        {bonuses.length > 0 && (
          <span className="mt-3 flex flex-wrap gap-2">
            {bonuses.map((line) => (
              <BonusTag key={line.key} label={scoreLabel(line.key, info)} points={line.points} tone={isMe ? 'mine' : 'neutral'} />
            ))}
          </span>
        )}
      </button>
    </li>
  )
}

export function FeedScreen() {
  const { world } = useAppData()
  const { openMatch } = useUi()
  const [view, setView] = useState<View>('activity')
  const today = useMemo(() => startOfDay(now()), [])

  const upcoming = useMemo(() => {
    const keys = new Set(Array.from({ length: DAYS_AHEAD }, (_, i) => dayKey(addDays(today, i))))
    const groups = new Map<string, MatchInfo[]>()
    for (const info of world.matches) {
      if (!keys.has(info.day) || info.friendsPlaying.length + info.friendsGoing.length === 0) continue
      const list = groups.get(info.day) ?? []
      list.push(info)
      groups.set(info.day, list)
    }
    return [...groups.values()]
  }, [world, today])

  return (
    <Screen title="Feed">
      <div className="mt-4 flex gap-2 px-4 py-1">
        <Chip active={view === 'activity'} onToggle={() => setView('activity')}>
          Check-ins
        </Chip>
        <Chip active={view === 'upcoming'} onToggle={() => setView('upcoming')}>
          Demnächst
        </Chip>
      </div>

      {view === 'activity' ? (
        <ul className="mt-2">
          {world.feed.map((item) => (
            <Post
              key={`${item.user.id}-${item.info.match.id}`}
              item={item}
              me={world.me}
              onOpen={() => openMatch(item.info.match.id)}
            />
          ))}
        </ul>
      ) : upcoming.length === 0 ? (
        <p className="t-meta mt-6 px-4 text-ink-2">
          In den nächsten 14 Tagen spielt niemand aus deinem Freundeskreis, und niemand hat ein Spiel vorgemerkt.
        </p>
      ) : (
        upcoming.map((list) => (
          <section key={list[0].day}>
            <DayHeading>{formatDayHeading(list[0].start, today)}</DayHeading>
            {list.map((info) => (
              <MatchRow key={info.match.id} info={info} detailed onSelect={() => openMatch(info.match.id)} />
            ))}
          </section>
        ))
      )}
      <div className="h-8" />
    </Screen>
  )
}
