import { CaretRight, Fire } from '@phosphor-icons/react'
import { now } from '../domain/clock'
import { mainStat, plural, SINGLE_GAMES, statLine, type TeamRecord } from '../domain/player'
import { Button } from './Button'
import { SPORT_LABEL, type Sport, type User } from '../domain/types'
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
  single = { games: 0, won: 0 },
  sport,
  streak,
  isMe,
  onOpenTeam,
  onPost,
  active = false,
}: {
  user: User
  /** Feste Teams der Person */
  records: TeamRecord[]
  /** Spiele ohne festes Team, zusammengezählt */
  single?: { games: number; won: number }
  /** Sportart fürs Beispiel auf der leeren Karte */
  sport?: Sport
  streak: number
  isMe: boolean
  onOpenTeam?(teamId: string): void
  /** Ohne eigenes Spiel: Knopf «Erstes Spiel posten» unter dem Beispiel */
  onPost?(): void
  /** Postet Trainings oder Wettkämpfe: ohne Team braucht es dann kein Beispiel mit Spielen */
  active?: boolean
}) {
  const first = user.name.split(' ')[0]
  // Noch kein Spiel gepostet: zeigen, was hier entsteht
  const preview = isMe && !(active && records.length === 0) && single.games === 0 && !records.some((r) => r.games > 0)
  return (
    <section aria-label="Spielerkarte" className="mx-4 rounded-lg bg-ink p-4 text-paper">
      <div className="flex items-center gap-4">
        <Avatar user={user} size={64} />
        <div className="min-w-0">
          <h2 className="t-display truncate">{user.name}</h2>
          <p className="t-meta text-paper/70">{seasonLabel(now())}</p>
          {streak >= 2 && (
            <p className="t-meta-strong mt-1 flex items-center gap-1">
              <Fire size={16} weight="fill" className="text-gold" aria-hidden />
              {streak} Spiele am Stück gepostet
            </p>
          )}
        </div>
      </div>
      {records.length === 0 && single.games === 0 ? (
        !isMe && !active && <p className="t-meta mt-4 text-paper/70">{first} spielt in keinem Team.</p>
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
          {single.games > 0 && (
            <li className="flex items-center gap-3 rounded-md bg-paper/10 p-2">
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block">{SINGLE_GAMES}</span>
                <span className="t-meta block text-paper/70">
                  {[plural(single.games, 'Spiel', 'Spiele'), plural(single.won, 'Sieg', 'Siege')].join(', ')}
                </span>
              </span>
            </li>
          )}
        </ul>
      )}
      {preview && <Example sport={records[0]?.sport ?? sport ?? 'unihockey'} onPost={onPost} />}
    </section>
  )
}

/**
 * Beispiel auf der leeren Karte: so sieht die Saison nach ein paar Spielen
 * aus. Gestrichelt umrandet und beschriftet, damit es niemand für echt hält.
 */
function Example({ sport, onPost }: { sport: Sport; onPost?(): void }) {
  const main = mainStat(sport)
  const values: [number, string][] = [
    [8, 'Spiele'],
    [5, 'Siege'],
    [11, main.label],
    [4, 'am Stück'],
  ]
  return (
    <div className="mt-4">
      <div className="rounded-md border border-dashed border-paper/40 p-3">
        <p className="t-meta text-paper/70">Beispiel: deine Karte nach acht Spielen</p>
        <dl className="mt-2 grid grid-cols-4 gap-2">
          {values.map(([value, label]) => (
            <div key={label} className="flex min-w-0 flex-col-reverse">
              <dt className="t-meta truncate text-paper/70">{label}</dt>
              <dd className="t-title tabular">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="t-meta mt-3 border-t border-paper/20 pt-3 text-paper/70">Dazu dein Platz in der Rangliste unter Freunden, Abzeichen und am Saisonende dein Rückblick als Bild.</p>
      </div>
      {onPost && (
        <Button variant="gold" className="mt-4" onClick={onPost}>
          Erstes Spiel posten
        </Button>
      )}
    </div>
  )
}
