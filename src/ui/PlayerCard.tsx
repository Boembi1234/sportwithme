import { CaretRight, Fire } from '@phosphor-icons/react'
import { now } from '../domain/clock'
import { mainStat, plural, statLine, type TeamRecord } from '../domain/player'
import { SPORT_LABEL, type User } from '../domain/types'
import { Avatar } from './Avatar'
import { SportIcon } from './SportIcon'
import { TeamBadge } from './TeamBadge'

/** Saison läuft von August bis Juli */
function seasonLabel(date: Date) {
  const start = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1
  return `Saison ${start}/${String((start + 1) % 100).padStart(2, '0')}`
}

/** Spielerkarte: Name, Saison, Serie und die Teams; steht zuoberst im Profil und am Ende des Einstiegs */
export function PlayerCard({
  user,
  records,
  streak,
  isMe,
  onOpenTeam,
}: {
  user: User
  records: TeamRecord[]
  streak: number
  isMe: boolean
  onOpenTeam?(teamId: string): void
}) {
  const first = user.name.split(' ')[0]
  return (
    <section aria-label="Spielerkarte" className="mx-4 rounded-lg bg-ink p-4 text-paper">
      <div className="flex items-center gap-4">
        <Avatar user={user} size={64} />
        <div className="min-w-0">
          <h2 className="t-display truncate">{user.name}</h2>
          <p className="t-meta text-paper/70">{seasonLabel(now())}</p>
          {streak >= 2 && (
            <p className="t-meta-strong mt-1 flex items-center gap-1">
              <Fire size={16} weight="fill" className="text-accent" aria-hidden />
              {streak} Spiele am Stück gepostet
            </p>
          )}
        </div>
      </div>
      {records.length === 0 ? (
        <p className="t-meta mt-4 text-paper/70">{isMe ? 'Noch keine Bilanz. Poste dein erstes Spiel, dann beginnt hier deine Saison.' : `${first} spielt in keinem Team.`}</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {records.map((r) => (
            <li key={r.team.id}>
              <button
                type="button"
                disabled={!onOpenTeam}
                onClick={() => onOpenTeam?.(r.team.id)}
                className="flex w-full items-center gap-3 rounded-md bg-paper/10 p-2 text-left active:bg-paper/20"
              >
                <TeamBadge name={r.team.name} crestUrl={r.team.crestUrl} color={r.team.color} />
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block truncate">{[r.team.name, r.team.label].filter(Boolean).join(' ')}</span>
                  <span className="t-meta flex items-center gap-1 text-paper/70">
                    <SportIcon sport={r.sport} size={14} aria-hidden />
                    {[SPORT_LABEL[r.sport], r.league].filter(Boolean).join(', ')}
                  </span>
                  {r.games > 0 && (
                    <span className="t-meta block truncate">
                      {[plural(r.games, 'Spiel', 'Spiele'), plural(r.won, 'Sieg', 'Siege'), statLine(r.sport, { [mainStat(r.sport).key]: r.totals[mainStat(r.sport).key] ?? 0 })].filter(Boolean).join(', ')}
                    </span>
                  )}
                </span>
                {onOpenTeam && <CaretRight size={18} aria-hidden className="text-paper/60" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
