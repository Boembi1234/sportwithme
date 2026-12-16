import { badgesFor, type Badge } from '../domain/badges'
import { formatDayMonthNumeric } from '../domain/dates'
import { plural } from '../domain/player'
import { POINTS } from '../domain/scoring'
import { SPORT_LABEL, type Sport, type User } from '../domain/types'
import type { World } from '../domain/world'
import { BadgeGrid, BADGE_ICON } from './BadgeGrid'
import { SportIcon } from './SportIcon'
import { Stamp } from './Stamp'
import { SwissMap } from './SwissMap'

const SPORTS: Sport[] = ['unihockey', 'fussball', 'handball', 'volleyball', 'eishockey']
const CANTONS = 26

/** Eine Halle im Pass: erster Besuch für den Stempel, dazu wie oft */
interface VenueStamp {
  venueId: string
  name: string
  city: string
  first: Date
  visits: number
  lastMatchId: string
}

function stamps(world: World, userId: string): VenueStamp[] {
  const byVenue = new Map<string, VenueStamp>()
  const checkIns = [...(world.standings.get(userId)?.checkIns ?? [])].sort((a, b) => a.checkIn.at.localeCompare(b.checkIn.at))
  for (const { checkIn } of checkIns) {
    const info = world.matchById.get(checkIn.matchId)
    if (!info) continue
    const known = byVenue.get(info.venue.id)
    if (known) {
      known.visits += 1
      known.lastMatchId = info.match.id
    } else
      byVenue.set(info.venue.id, { venueId: info.venue.id, name: info.venue.name, city: info.venue.city, first: new Date(checkIn.at), visits: 1, lastMatchId: info.match.id })
  }
  // Neueste Halle zuerst
  return [...byVenue.values()].reverse()
}

/** Offene Abzeichen, die am nächsten sind */
export function nextGoals(badges: Badge[], count = 3): Badge[] {
  return badges
    .filter((b) => !b.earned)
    .sort((a, b) => b.progress / b.target - a.progress / a.target || a.target - a.progress - (b.target - b.progress))
    .slice(0, count)
}

/** Nächste Ziele mit Fortschritt */
function Goals({ badges }: { badges: Badge[] }) {
  const goals = nextGoals(badges)
  if (goals.length === 0) return null
  return (
    <section className="mt-8 px-4">
      <h3 className="t-title">Nächste Ziele</h3>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {goals.map((goal) => {
          const Glyph = BADGE_ICON[goal.icon]
          const left = goal.target - goal.progress
          return (
            <li key={goal.id} className="flex min-h-16 items-center gap-3 py-3">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-ink-2">
                <Glyph size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="t-body-strong truncate">{goal.title}</span>
                  <span className="t-meta tabular shrink-0 text-ink-2">
                    {goal.progress} von {goal.target}
                  </span>
                </span>
                <span className="t-meta block text-ink-2">
                  {goal.description}, {left === 1 ? 'noch 1' : `noch ${left}`}
                </span>
                <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.round((goal.progress / goal.target) * 100)}%` }} />
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * Was jemand als Fan zusammenträgt: Zahlen, Kantone, Sportarten, Stempel
 * der Hallen und Abzeichen. Im eigenen Tab und im Profil von Freunden.
 */
export function Collection({ world, user, onOpenMatch, heading = true, goals = false }: { world: World; user: User; onOpenMatch(id: string): void; heading?: boolean; goals?: boolean }) {
  const standing = world.standings.get(user.id)
  const cantons = standing?.collection.cantons ?? new Set<string>()
  const venueStamps = stamps(world, user.id)
  const fanBadges = badgesFor(world, user.id)
  const isMe = user.id === world.me.id

  return (
    <div>
      {heading && <h3 className="t-title mt-8 px-4">Sammlung</h3>}
      <dl className="mt-4 grid grid-cols-4 gap-2 px-4">
        {(
          [
            ['Spiele', standing?.checkIns.length ?? 0],
            ['Hallen', standing?.collection.venues.size ?? 0],
            ['Kantone', cantons.size],
            ['Punkte', standing?.points ?? 0],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="t-meta text-ink-2">{label}</dt>
            <dd className="t-display tabular">{value}</dd>
          </div>
        ))}
      </dl>

      {goals && <Goals badges={fanBadges} />}

      <section className="mt-8 px-4">
        <div className="flex items-baseline justify-between">
          <h3 className="t-title">Kantone</h3>
          <p className="t-meta tabular text-ink-2">
            {cantons.size} von {CANTONS}
          </p>
        </div>
        <div className="mt-3">
          <SwissMap unlocked={cantons} />
        </div>
      </section>

      <section className="mt-8">
        <h3 className="t-title px-4">Sportarten</h3>
        <ul className="mt-3 flex justify-between px-4" aria-label="Sportarten">
          {SPORTS.map((sport) => {
            const have = standing?.collection.sports.has(sport) ?? false
            return (
              <li key={sport} className="flex w-16 flex-col items-center text-center">
                <span
                  className={[
                    'grid size-12 place-items-center rounded-full',
                    have ? 'border-2 border-accent text-accent-pressed' : 'border border-dashed border-ink-3 text-ink-3',
                  ].join(' ')}
                >
                  <SportIcon sport={sport} size={22} aria-hidden />
                </span>
                <span className={['t-caption mt-1 block', have ? 'text-ink' : 'text-ink-2'].join(' ')}>{SPORT_LABEL[sport]}</span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mt-8">
        <div className="flex items-baseline justify-between px-4">
          <h3 className="t-title">Stempel</h3>
          <p className="t-meta tabular text-ink-2">{plural(venueStamps.length, 'Halle', 'Hallen')}</p>
        </div>
        {venueStamps.length === 0 ? (
          <p className="t-meta mt-2 px-4 text-ink-2">
            {isMe ? 'Check an einem Spiel ein, dann bekommst du den ersten Stempel.' : `${user.name.split(' ')[0]} hat noch keine Halle gesammelt.`}
          </p>
        ) : (
          <ul className="mt-3 grid grid-cols-3 gap-y-5 px-2">
            {venueStamps.map((s) => (
              <li key={s.venueId}>
                <button type="button" onClick={() => onOpenMatch(s.lastMatchId)} className="flex w-full flex-col items-center text-center active:opacity-70">
                  <Stamp venue={s.name} city={s.city} date={s.first} size={88} tone={isMe ? 'mine' : 'neutral'} />
                  <span className="t-caption mt-2 line-clamp-2 px-1">{s.name}</span>
                  <span className="t-caption tabular text-ink-2">
                    {s.visits > 1 ? `${s.visits}× besucht` : formatDayMonthNumeric(s.first)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-baseline justify-between px-4">
          <h3 className="t-title">Abzeichen</h3>
          <p className="t-meta tabular text-ink-2">
            {fanBadges.filter((b) => b.earned).length} von {fanBadges.length}
          </p>
        </div>
        <div className="mt-3">
          <BadgeGrid badges={fanBadges} />
        </div>
      </section>

      {isMe && (
        <p className="t-meta mt-8 px-4 text-ink-2">
          Jedes besuchte Spiel bringt {POINTS.visit} Punkte, Neues mehr: Halle +{POINTS.newVenue}, Liga +{POINTS.newLeague}, Kanton +{POINTS.newCanton}, Sportart +{POINTS.newSport}.
        </p>
      )}
    </div>
  )
}
