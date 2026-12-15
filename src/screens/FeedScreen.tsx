import { Medal } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { now } from '../domain/clock'
import { addDays, dayKey, formatDateShort, formatDayHeading, formatTime, startOfDay } from '../domain/dates'
import type { ScoreKey } from '../domain/scoring'
import type { User } from '../domain/types'
import { isOver, outcome, pendingReport, reportHighlights } from '../domain/reports'
import type { CheckInItem, MatchInfo, ReportItem } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Avatar, AvatarStack } from '../ui/Avatar'
import { BonusTag } from '../ui/BonusTag'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { MatchRow } from '../ui/MatchRow'
import { ApplauseButton, ReportNotes, ReportPhotos, ReportStats } from '../ui/ReportBody'
import { scoreLabel } from '../ui/ScoreBreakdown'
import { DayHeading, Screen } from '../ui/Screen'
import { SportIcon } from '../ui/SportIcon'
import { Stamp } from '../ui/Stamp'

type View = 'activity' | 'upcoming'

const BONUS_KEYS: ScoreKey[] = ['newVenue', 'newLeague', 'newCanton', 'newSport']
const DAYS_AHEAD = 14

function join(parts: string[]) {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}`
}

const firstName = (user: User) => user.name.split(' ')[0]

/** "Sara spielte. Mit dir und Nina." */
function context(item: CheckInItem, me: User): string {
  const parts: string[] = []
  const players = item.info.friendsPlaying.filter((u) => u.id !== item.user.id).map(firstName)
  if (players.length > 0) parts.push(`${join(players)} ${players.length === 1 ? 'spielte' : 'spielten'}.`)
  const others = item.companions.filter((u) => u.id !== me.id).map(firstName)
  const withMe = item.companions.some((u) => u.id === me.id)
  if (withMe || others.length > 0) parts.push(`Mit ${join([...(withMe ? ['dir'] : []), ...others])}.`)
  return parts.join(' ')
}

/** Heim über Gast mit Resultat, darunter Halle und Liga */
function Scoreline({ info, ownTeamId }: { info: MatchInfo; ownTeamId?: string }) {
  const result = info.result
  // In Spielberichten ist das eigene Team fett, der Gegner normal gesetzt
  const weight = (teamId: string) => (!ownTeamId || teamId === ownTeamId ? 't-body-strong' : 't-body')
  return (
    <span className="mt-3 block">
      <span className={[weight(info.home.id), 'flex justify-between gap-4'].join(' ')}>
        <span className="truncate">{info.home.name}</span>
        {result && <span className="tabular">{result.home}</span>}
      </span>
      <span className={[weight(info.away.id), 'flex justify-between gap-4'].join(' ')}>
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
  )
}

function Post({ item, me, onOpen }: { item: CheckInItem; me: User; onOpen(): void }) {
  const isMe = item.user.id === me.id
  const note = context(item, me)
  const { info, score } = item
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

        <span className="flex items-center gap-4">
          <span className="min-w-0 flex-1">
            <Scoreline info={info} />
          </span>
          <Stamp venue={info.venue.name} city={info.venue.city} date={info.start} size={72} tone={isMe ? 'mine' : 'neutral'} />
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

/** "Du und Tim", "Lena Meier", "Du, Tim und Jonas" */
function authors(info: MatchInfo, me: User): string {
  if (info.reports.length === 1) return info.reports[0].user.id === me.id ? 'Du' : info.reports[0].user.name
  return join(info.reports.map((r) => (r.user.id === me.id ? 'Du' : firstName(r.user))))
}

/** Freunde, die zugeschaut haben: "Luca und Nina waren dabei." */
function spectators(info: MatchInfo): string {
  const names = [...(info.iCheckedIn ? ['Du'] : []), ...info.friendsCheckedIn.map(firstName)]
  if (names.length === 0) return ''
  if (names.length === 1) return `${names[0]} ${names[0] === 'Du' ? 'warst' : 'war'} dabei.`
  return `${join(names)} waren dabei.`
}

const OUTCOME_LABEL = { win: 'Sieg', loss: 'Niederlage', draw: 'Unentschieden' }

/** Grosses Resultat: das, was man im Feed zuerst sieht */
function Scoreboard({ info, ownTeamId }: { info: MatchInfo; ownTeamId?: string }) {
  const result = info.result
  const ended = ownTeamId ? outcome(info, ownTeamId) : null
  const rows = [
    { team: info.home, score: result?.home, other: result?.away },
    { team: info.away, score: result?.away, other: result?.home },
  ]
  return (
    <span className="mt-4 block">
      {ended && (
        <span
          className={[
            't-caption inline-flex h-6 items-center rounded-sm px-2 font-semibold',
            ended === 'win' ? 'bg-ink text-paper' : 'bg-surface text-ink',
          ].join(' ')}
        >
          {OUTCOME_LABEL[ended]}
          {result?.note ? ` ${result.note}` : ''}
        </span>
      )}
      {rows.map(({ team, score, other }) => (
        <span key={team.id} className="mt-1 flex items-center justify-between gap-4">
          <span className={['t-title min-w-0 truncate', !ownTeamId || team.id === ownTeamId ? '' : 'text-ink-2'].join(' ')}>{team.name}</span>
          {score !== undefined && (
            <span className={['t-numeral tabular', other !== undefined && score < other ? 'text-ink-3' : ''].join(' ')}>{score}</span>
          )}
        </span>
      ))}
      <span className="t-meta mt-2 flex items-center gap-2 text-ink-2">
        <SportIcon sport={info.sport} size={20} aria-hidden className="shrink-0" />
        <span className="truncate">
          {info.venue.name}, {info.league.name}
        </span>
      </span>
    </span>
  )
}

/** Ein Beitrag pro Spiel, auch wenn mehrere aus dem Freundeskreis berichten */
function ReportPost({ item, me, highlights, onOpen, onApplause, onShare }: { item: ReportItem; me: User; highlights: string[]; onOpen(): void; onApplause(on: boolean): void; onShare(): void }) {
  const { info } = item
  const teamIds = new Set(info.reports.map((r) => r.team.id))
  const watched = spectators(info)

  return (
    <li className="relative after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-line last:after:hidden">
      <button type="button" onClick={onOpen} className="block w-full px-4 pt-4 text-left active:bg-surface">
        <span className="flex items-center gap-3">
          <AvatarStack people={info.reports.map((r) => ({ user: r.user, playing: true }))} />
          <span className="min-w-0 flex-1">
            <span className="t-body-strong block truncate">{authors(info, me)}</span>
            <span className="t-meta block text-ink-2">Spielbericht vom {formatDateShort(info.start)}</span>
          </span>
        </span>

        <ReportPhotos info={info} me={me} />
        <Scoreboard info={info} ownTeamId={teamIds.size === 1 ? [...teamIds][0] : undefined} />

        <span className="mt-4 block">
          <ReportStats info={info} me={me} />
        </span>
        {highlights.length > 0 && (
          <span className="mt-3 flex flex-wrap gap-2">
            {highlights.map((label) => (
              <span key={label} className="t-caption flex h-6 items-center gap-1 rounded-sm bg-surface px-2 font-semibold">
                <Medal size={16} weight="fill" aria-hidden />
                {label}
              </span>
            ))}
          </span>
        )}
        <ReportNotes info={info} me={me} />
        {watched && <span className="t-meta mt-3 block text-ink-2">{watched}</span>}
      </button>
      <div className="px-4 pb-1 pt-1">
        <ApplauseButton info={info} onToggle={onApplause} onShare={onShare} />
      </div>
    </li>
  )
}

export function FeedScreen() {
  const { world, setApplause, answerInvitation, answerTeamInvite } = useAppData()
  const { openMatch, openReport, openShare } = useUi()
  const [view, setView] = useState<View>('activity')
  const pending = pendingReport(world, now())
  const invitations = world.matches.filter((info) => info.invitedBy.length > 0 && !isOver(info, now()))
  const teamInvites = world.teamInvites.flatMap((invite) => {
    if (invite.toUserId !== world.me.id || invite.status !== 'open') return []
    const team = world.teams.find((t) => t.id === invite.teamId)
    const from = world.friends.find((u) => u.id === invite.fromUserId)
    const league = team && world.leagues.find((l) => l.id === team.leagueId)
    return team && from && league ? [{ team, from, league }] : []
  })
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
          Aktivität
        </Chip>
        <Chip active={view === 'upcoming'} onToggle={() => setView('upcoming')}>
          Demnächst
        </Chip>
      </div>

      {view === 'activity' ? (
        <>
          {teamInvites.map(({ team, from, league }) => (
            <div key={team.id} className="mt-3 border-b border-line px-4 pb-4">
              <div className="flex items-center gap-3">
                <Avatar user={from} />
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block truncate">{firstName(from)} holt dich ins Team</span>
                  <span className="t-meta block truncate text-ink-2">{[team.name, team.label].filter(Boolean).join(' ')}</span>
                  <span className="t-meta flex items-center gap-1 truncate text-ink-2">
                    <SportIcon sport={league.sport} size={16} aria-hidden />
                    {league.name}
                  </span>
                </span>
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="selected" onClick={() => answerTeamInvite(team.id, true)}>
                  Ich spiele hier
                </Button>
                <Button variant="secondary" onClick={() => answerTeamInvite(team.id, false)}>
                  Nein
                </Button>
              </div>
            </div>
          ))}
          {invitations.map((info) => {
            const from = info.invitedBy[0]
            return (
              <div key={info.match.id} className="mt-3 border-b border-line px-4 pb-4">
                <button type="button" onClick={() => openMatch(info.match.id)} className="flex w-full items-center gap-3 text-left">
                  <Avatar user={from} playing={info.friendsPlaying.some((u) => u.id === from.id)} />
                  <span className="min-w-0 flex-1">
                    <span className="t-body-strong block truncate">{firstName(from)} lädt dich ein</span>
                    <span className="t-meta block truncate text-ink-2">
                      {info.home.name} gegen {info.away.name}
                    </span>
                    <span className="t-meta block truncate text-ink-2">
                      {formatDateShort(info.start)}, {formatTime(info.start)}, {info.venue.name}
                    </span>
                  </span>
                </button>
                <div className="mt-3 flex gap-2">
                  <Button variant="selected" onClick={() => answerInvitation(info.match.id, from.id, true)}>
                    Ich gehe hin
                  </Button>
                  <Button variant="secondary" onClick={() => answerInvitation(info.match.id, from.id, false)}>
                    Kann nicht
                  </Button>
                </div>
              </div>
            )
          })}
          {pending && (
            <div className="mt-3 border-b border-line px-4 pb-4">
              <p className="t-body-strong">Dein Spiel ist vorbei</p>
              <p className="t-meta text-ink-2">
                {pending.home.name} gegen {pending.away.name}, {formatDateShort(pending.start)}
              </p>
              <Button variant="secondary" className="mt-3" onClick={() => openReport(pending.match.id)}>
                Spielbericht schreiben
              </Button>
            </div>
          )}
          <ul className="mt-2">
            {world.feed.map((item) =>
              item.kind === 'report' ? (
                <ReportPost
                  key={`report-${item.info.match.id}`}
                  item={item}
                  me={world.me}
                  highlights={item.info.reports.flatMap((entry) => {
                    const who = item.info.reports.length > 1 ? `${entry.user.id === world.me.id ? 'Du' : firstName(entry.user)}: ` : ''
                    return reportHighlights(world, entry).map((label) => who + label)
                  })}
                  onOpen={() => openMatch(item.info.match.id)}
                  onApplause={(on) => setApplause(item.info.match.id, on)}
                  onShare={() => openShare(item.info.match.id)}
                />
              ) : (
                <Post
                  key={`${item.user.id}-${item.info.match.id}`}
                  item={item}
                  me={world.me}
                  onOpen={() => openMatch(item.info.match.id)}
                />
              ),
            )}
          </ul>
        </>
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
