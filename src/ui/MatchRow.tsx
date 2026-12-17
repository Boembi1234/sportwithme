import { formatDateShort, formatTime } from '../domain/dates'
import { POINTS } from '../domain/scoring'
import type { MatchInfo } from '../domain/world'
import { AvatarStack, type Person } from './Avatar'
import { BonusTag } from './BonusTag'
import { SportIcon } from './SportIcon'
import { leagueName } from '../domain/types'

function firstName(name: string) {
  return name.split(' ')[0]
}

function list(names: string[]) {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`
}

/** "Lena spielt. Du und Luca gehen hin." */
export function friendsSentence(info: MatchInfo): string {
  const parts: string[] = []
  const playing = [...(info.mePlayer ? ['Du'] : []), ...info.friendsPlaying.map((u) => firstName(u.name))]
  if (playing.length === 1) parts.push(`${playing[0]} ${info.mePlayer ? 'spielst' : 'spielt'}.`)
  if (playing.length > 1) parts.push(`${list(playing)} spielen.`)
  const going = [...(info.iGo ? ['Du'] : []), ...info.friendsGoing.map((u) => firstName(u.name))]
  if (going.length === 1) parts.push(`${going[0]} ${info.iGo ? 'gehst' : 'geht'} hin.`)
  if (going.length > 1) parts.push(`${list(going)} gehen hin.`)
  return parts.join(' ')
}

export function matchPeople(info: MatchInfo): Person[] {
  return [
    ...(info.mePlayer ? [{ user: info.mePlayer, playing: true }] : []),
    ...info.friendsPlaying.map((user) => ({ user, playing: true })),
    ...info.friendsGoing.map((user) => ({ user, playing: false })),
  ]
}

interface MatchRowProps {
  info: MatchInfo
  /** Im Hallen-Sheet steht die Halle schon im Titel */
  hideVenue?: boolean
  /** Schreibt aus, wer spielt und wer hingeht */
  detailed?: boolean
  /** Zeigt, welche Liga oder Sportart für mich neu wäre */
  bonuses?: boolean
  /** Für Listen über mehrere Tage */
  showDate?: boolean
  onSelect?(): void
}

/** Spielplan-Zeile: Zeit links, Heim über Gast, Halle und Liga darunter. */
export function MatchRow({ info, hideVenue = false, detailed = false, bonuses = false, showDate = false, onSelect }: MatchRowProps) {
  const people = matchPeople(info)
  // Ausgeschrieben nur für Screenreader: sichtbar sind die Avatare
  const sentence = detailed ? friendsSentence(info) : ''
  const Tag = onSelect ? 'button' : 'div'

  return (
    <Tag
      {...(onSelect ? { type: 'button' as const, onClick: onSelect } : {})}
      // Haarlinie beginnt an der Textkante (16 + 48 + 12), nicht am Bildschirmrand
      className="relative flex w-full items-start gap-3 px-4 py-3 text-left after:absolute after:bottom-0 after:left-19 after:right-0 after:h-px after:bg-line last:after:hidden active:bg-surface"
    >
      <span className="flex w-12 shrink-0 flex-col gap-1">
        <time dateTime={info.match.start} className="t-body-strong tabular">
          {formatTime(info.start)}
        </time>
        <SportIcon sport={info.sport} size={20} className="text-ink-2" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="t-body-strong block truncate">{info.home.name}</span>
        <span className="t-body-strong block truncate">{info.away.name}</span>
        <span className="t-meta mt-0.5 block truncate text-ink-2">
          {showDate && `${formatDateShort(info.start)}, `}
          {[hideVenue ? '' : info.venue.name, leagueName(info.league)].filter(Boolean).join(', ')}
        </span>
        {sentence && <span className="sr-only">{sentence}</span>}
        {bonuses && (info.fresh.sport || info.fresh.league) && (
          <span className="mt-2 flex flex-wrap gap-2">
            {info.fresh.sport && <BonusTag label="Neue Sportart" points={POINTS.newSport} />}
            {info.fresh.league && <BonusTag label="Neue Liga" points={POINTS.newLeague} />}
          </span>
        )}
      </span>

      <AvatarStack people={people} />
    </Tag>
  )
}
