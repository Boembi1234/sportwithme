import type { ScoreKey, ScoreLine } from '../domain/scoring'
import type { MatchInfo } from '../domain/world'

function firstNames(info: MatchInfo) {
  return info.friendsPlaying.map((u) => u.name.split(' ')[0])
}

export function scoreLabel(key: ScoreKey, info: MatchInfo): string {
  switch (key) {
    case 'visit':
      return 'Spiel besucht'
    case 'newVenue':
      return info.venue.kind === 'stadion' ? 'Neues Stadion' : 'Neue Halle'
    case 'newLeague':
      return 'Neue Liga'
    case 'newCanton':
      return 'Neuer Kanton'
    case 'newSport':
      return 'Neue Sportart'
    case 'friendPlays': {
      const names = firstNames(info)
      return names.length === 1 ? `${names[0]} spielt` : 'Freunde spielen'
    }
    case 'friendsPresent':
      return 'Freunde vor Ort'
  }
}

/** Liste «Grund links, Punkte rechts» mit Haarlinien dazwischen */
export function ScoreBreakdown({ lines, info }: { lines: ScoreLine[]; info: MatchInfo }) {
  return (
    <ul className="divide-y divide-line">
      {lines.map((line) => (
        <li key={line.key} className="flex h-11 items-center justify-between">
          <span className="t-body">{scoreLabel(line.key, info)}</span>
          <span className="t-body-strong tabular">+{line.points}</span>
        </li>
      ))}
    </ul>
  )
}
