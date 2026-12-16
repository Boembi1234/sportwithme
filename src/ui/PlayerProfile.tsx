import { Binoculars, CaretRight, Fire, Medal, TShirt } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { badgesFor } from '../domain/badges'
import { now } from '../domain/clock'
import { formatDateShort, formatDayMonthNumeric } from '../domain/dates'
import { bySeason, playedGames, playerBadges, playerStreak, plural, seasonLines, seasonName, seasonOf, statLine, teamRecords, together, totalsOf } from '../domain/player'
import { potmWinners } from '../domain/matchday'
import { recapReady } from '../domain/recap'
import { Chip } from './Chip'
import { REPORT_STATS } from '../domain/reports'
import { POINTS } from '../domain/scoring'
import { SPORT_LABEL, type Sport, type User } from '../domain/types'
import type { World } from '../domain/world'
import { Avatar } from './Avatar'
import { BadgeGrid } from './BadgeGrid'
import { SportIcon } from './SportIcon'
import { Stat } from './Stat'
import { SwissMap } from './SwissMap'
import { TeamBadge } from './TeamBadge'

const SPORTS: Sport[] = ['unihockey', 'fussball', 'handball', 'volleyball', 'eishockey']
const HISTORY = 6

const OUTCOME = {
  win: { label: 'S', title: 'Sieg', cls: 'bg-win text-paper' },
  draw: { label: 'U', title: 'Unentschieden', cls: 'bg-draw text-paper' },
  loss: { label: 'N', title: 'Niederlage', cls: 'bg-loss text-paper' },
} as const

/** Saison läuft von August bis Juli */
export function seasonLabel(date: Date) {
  const start = date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1
  return `Saison ${start}/${String((start + 1) % 100).padStart(2, '0')}`
}

interface PlayerProfileProps {
  world: World
  user: User
  onOpenMatch(id: string): void
  onOpenTeam?(teamId: string): void
  /** Erscheint direkt unter der Spielerkarte, z. B. die nächsten Spiele */
  after?: React.ReactNode
  /** Saison-Rückblick öffnen; nur im eigenen Profil */
  onOpenRecap?(season: number): void
}

/**
 * Profil einer Person in der Reihenfolge der Spezifikation: Spielerkarte,
 * Spiele pro Team, Spielverlauf, Sammlung als Fan, Abzeichen. Für mich und
 * für Freunde gleich; bei Freunden kommt «Gemeinsam» dazu.
 */
export function PlayerProfile({ world, user, onOpenMatch, onOpenTeam, after, onOpenRecap }: PlayerProfileProps) {
  const isMe = user.id === world.me.id
  const first = user.name.split(' ')[0]
  const records = useMemo(() => teamRecords(world, user.id), [world, user.id])
  const games = useMemo(() => playedGames(world, user.id), [world, user.id])
  const shared = useMemo(() => (isMe ? [] : together(world, user.id)), [world, user.id, isMe])
  const standing = world.standings.get(user.id)
  const [all, setAll] = useState(false)
  const fanBadges = badgesFor(world, user.id)
  const winners = useMemo(() => potmWinners(world, now()), [world])
  const potmWins = games.filter((g) => winners.get(g.info.match.id) === user.id).length
  const ownBadges = playerBadges(world, user.id, potmWins)
  const streak = playerStreak(world, user.id, now())
  const seasons = useMemo(() => bySeason(games), [games])
  const sports = [...new Set(games.map((g) => g.info.sport))]
  const [sport, setSport] = useState<Sport | null>(null)
  const activeSport = sport ?? sports[0] ?? null
  const sportTeams = records.filter((r) => r.sport === activeSport && r.games > 0)
  const [teamId, setTeamId] = useState<string | null>(null)
  const season = seasons[0]?.season ?? seasonOf(now())
  const lines = activeSport
    ? seasonLines(world, games, season).filter((l) => l.sport === activeSport && (!teamId || l.team.id === teamId))
    : []
  const shownGames = all ? games : games.slice(0, HISTORY)

  return (
    <div>
      {/* Spielerkarte */}
      <section aria-label="Spielerkarte" className="mx-4 rounded-lg bg-ink p-4 text-paper">
        <div className="flex items-center gap-4">
          <Avatar user={user} size={64} />
          <div className="min-w-0">
            <h2 className="t-display truncate">{user.name}</h2>
            <p className="t-meta text-paper/70">{seasonLabel(now())}</p>
            {streak >= 2 && (
              <p className="t-meta-strong mt-1 flex items-center gap-1">
                <Fire size={16} weight="fill" className="text-accent" aria-hidden />
                {streak} Spiele in Folge gepostet
              </p>
            )}
          </div>
        </div>
        {records.length === 0 ? (
          <p className="t-meta mt-4 text-paper/70">{isMe ? 'Du spielst in keinem Team. Füge deins hinzu, dann postest du Resultate.' : `${first} spielt in keinem Team.`}</p>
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
                      {SPORT_LABEL[r.sport]}, {r.league}
                    </span>
                  </span>
                  {onOpenTeam && <CaretRight size={18} aria-hidden className="text-paper/60" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {after}

      {onOpenRecap &&
        seasons
          .filter((x) => recapReady(x.season, now()))
          .slice(0, 2)
          .map((x) => (
            <button
              key={x.season}
              type="button"
              onClick={() => onOpenRecap(x.season)}
              className="mx-4 mt-4 flex min-h-14 w-[calc(100%-2rem)] items-center gap-3 rounded-lg bg-accent px-4 py-3 text-left text-paper active:bg-accent-pressed"
            >
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block">Dein Rückblick {seasonName(x.season)}</span>
                <span className="t-meta block text-paper/80">{plural(x.games.length, 'Spiel', 'Spiele')}, als Bild zum Teilen</span>
              </span>
              <CaretRight size={18} aria-hidden />
            </button>
          ))}

      {/* Saisonwerte je Team und Wettbewerb */}
      {activeSport && (
        <section className="mt-8">
          <h3 className="t-title px-4">Saison {seasonName(season)}</h3>
          {(sports.length > 1 || sportTeams.length > 1) && (
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4">
              {sports.length > 1 &&
                sports.map((sp) => (
                  <Chip
                    key={sp}
                    active={sp === activeSport}
                    onToggle={() => {
                      setSport(sp)
                      setTeamId(null)
                    }}
                  >
                    {SPORT_LABEL[sp]}
                  </Chip>
                ))}
              {sportTeams.length > 1 && (
                <>
                  <Chip active={!teamId} onToggle={() => setTeamId(null)}>
                    Alle Teams
                  </Chip>
                  {sportTeams.map((r) => (
                    <Chip key={r.team.id} active={teamId === r.team.id} onToggle={() => setTeamId(r.team.id)}>
                      {r.team.name}
                    </Chip>
                  ))}
                </>
              )}
            </div>
          )}
          {lines.length === 0 ? (
            <p className="t-meta mt-2 px-4 text-ink-2">In dieser Saison noch keine Spiele.</p>
          ) : (
            lines.map((l) => (
              <div key={`${l.team.id}:${l.competition}`} className="mt-4 px-4">
                <p className="t-meta flex items-center gap-2 text-ink-2">
                  <SportIcon sport={l.sport} size={16} aria-hidden />
                  {l.team.name}, {l.competition}
                </p>
                <dl className="mt-2 grid grid-cols-3 gap-x-4 gap-y-3">
                  <Stat label="Spiele" value={l.totals.games} />
                  <Stat label="S-U-N" value={`${l.totals.won}-${l.totals.drawn}-${l.totals.lost}`} />
                  {REPORT_STATS[l.sport].map((def) => (
                    <Stat key={def.key} label={def.short} value={l.totals.totals[def.key] ?? 0} />
                  ))}
                </dl>
              </div>
            ))
          )}
        </section>
      )}

      {/* Spielverlauf aus den eigenen Berichten */}
      {games.length > 0 && (
        <section className="mt-8">
          <h3 className="t-title px-4">Spielverlauf</h3>
          {bySeason(shownGames).map((group) => (
          <div key={group.season}>
          <p className="t-meta-strong mt-4 px-4 text-ink-2">Saison {seasonName(group.season)}</p>
          <ul className="mt-1">
            {group.games.map((g) => {
              const o = g.outcome ? OUTCOME[g.outcome] : null
              const r = g.info.result
              const own = r ? (g.team.id === g.info.home.id ? `${r.home}:${r.away}` : `${r.away}:${r.home}`) : '–'
              const line = statLine(g.info.sport, g.entry.stats)
              return (
                <li key={g.info.match.id}>
                  <button type="button" onClick={() => onOpenMatch(g.info.match.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface">
                    <span title={o?.title} className={['t-meta-strong grid size-8 shrink-0 place-items-center rounded-sm', o?.cls ?? 'bg-surface text-ink-2'].join(' ')}>
                      <span aria-hidden>{o?.label ?? '?'}</span>
                      <span className="sr-only">{o?.title ?? 'Ohne Resultat'}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="t-body-strong flex items-center gap-1 truncate">
                        gegen {g.opponent.name}
                        {winners.get(g.info.match.id) === user.id && (
                          <Medal size={16} weight="fill" className="shrink-0 text-accent" aria-label="Spieler des Spiels" />
                        )}
                      </span>
                      <span className="t-meta block truncate text-ink-2">
                        {formatDateShort(g.info.start)}
                        {line && `, ${line}`}
                      </span>
                    </span>
                    <span className="t-body-strong tabular">{own}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          </div>
          ))}
          {games.length > HISTORY && (
            <button type="button" onClick={() => setAll(!all)} className="t-meta-strong mx-4 h-11 text-ink-2 underline underline-offset-4">
              {all ? 'Weniger zeigen' : `Alle ${games.length} Spiele`}
            </button>
          )}
          <h4 className="t-body-strong mt-6 px-4">Karriere</h4>
          {sports.map((sp) => {
            const t = totalsOf(games, sp)
            return (
              <div key={sp} className="mt-2 px-4">
                <p className="t-meta flex items-center gap-2 text-ink-2">
                  <SportIcon sport={sp} size={16} aria-hidden />
                  {SPORT_LABEL[sp]}, {plural(seasons.filter((x) => x.games.some((g) => g.info.sport === sp)).length, 'Saison', 'Saisons')}
                </p>
                <dl className="mt-2 grid grid-cols-3 gap-x-4 gap-y-3">
                  <Stat label="Spiele" value={t.games} />
                  <Stat label="Siege" value={t.won} />
                  {REPORT_STATS[sp].slice(0, 2).map((def) => (
                    <Stat key={def.key} label={def.short} value={t.totals[def.key] ?? 0} />
                  ))}
                </dl>
              </div>
            )
          })}
        </section>
      )}

      {/* Gemeinsam: Spiele, an denen wir beide waren */}
      {!isMe && (
        <section className="mt-8">
          <h3 className="t-title px-4">Gemeinsam</h3>
          {shared.length === 0 ? (
            <p className="t-meta mt-1 px-4 text-ink-2">Ihr wart noch an keinem Spiel zusammen.</p>
          ) : (
            <ul className="mt-2">
              {shared.slice(0, 5).map((info) => (
                <li key={info.match.id}>
                  <button type="button" onClick={() => onOpenMatch(info.match.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface">
                    <SportIcon sport={info.sport} size={20} aria-hidden className="shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="t-body-strong block truncate">
                        {info.home.name} gegen {info.away.name}
                      </span>
                      <span className="t-meta block truncate text-ink-2">
                        {formatDateShort(info.start)}, {info.venue.name}
                      </span>
                    </span>
                    {info.result && (
                      <span className="t-body-strong tabular">
                        {info.result.home}:{info.result.away}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Sammlung: was man als Fan zusammenträgt */}
      <section className="mt-8">
        <h3 className="t-title px-4">Sammlung</h3>
        <p className="t-meta mt-1 px-4 text-ink-2">
          Als Fan sammelst du Hallen, Ligen und Kantone. Jedes besuchte Spiel bringt {POINTS.visit} Punkte, Neues mehr: Halle +{POINTS.newVenue}, Liga +{POINTS.newLeague}, Kanton +{POINTS.newCanton}, Sportart +{POINTS.newSport}.
        </p>
        <p className="t-body-strong mt-4 flex items-center gap-2 px-4">
          <Binoculars size={20} aria-hidden />
          Zugeschaut
        </p>
        <dl className="mt-2 flex gap-4 px-4">
          <Stat label="Spiele" value={standing?.checkIns.length ?? 0} />
          <Stat label="Hallen" value={standing?.collection.venues.size ?? 0} />
          <Stat label="Kantone" value={standing?.collection.cantons.size ?? 0} />
          <Stat label="Punkte" value={standing?.points ?? 0} />
        </dl>
        <div className="mt-4 px-4">
          <SwissMap unlocked={standing?.collection.cantons ?? new Set()} />
        </div>
        <ul className="mt-4 flex gap-3 px-4" aria-label="Sportarten">
          {SPORTS.map((sport) => {
            const have = standing?.collection.sports.has(sport) ?? false
            return (
              <li key={sport} className="w-18">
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
        {(standing?.checkIns.length ?? 0) > 0 && (
          <ul className="no-scrollbar mt-4 flex gap-3 overflow-x-auto px-4" aria-label="Zuletzt besucht">
            {[...(standing?.checkIns ?? [])]
              .sort((a, b) => b.checkIn.at.localeCompare(a.checkIn.at))
              .slice(0, 10)
              .map(({ checkIn }) => {
                const info = world.matchById.get(checkIn.matchId)!
                return (
                  <li key={checkIn.matchId} className="w-20 shrink-0">
                    <button type="button" onClick={() => onOpenMatch(info.match.id)} className="block w-full text-left">
                      <span className="t-caption tabular grid size-14 -rotate-8 place-items-center rounded-full border-2 border-accent font-semibold text-accent-pressed">
                        {formatDayMonthNumeric(new Date(checkIn.at))}
                      </span>
                      <span className="t-caption mt-2 line-clamp-2">{info.venue.name}</span>
                    </button>
                  </li>
                )
              })}
          </ul>
        )}
      </section>

      {/* Abzeichen: Spieler und Fan getrennt */}
      <section className="mt-8">
        <h3 className="t-title px-4">Abzeichen</h3>
        {ownBadges.length > 0 && (
          <>
            <p className="t-meta-strong mt-3 flex items-center gap-2 px-4">
              <TShirt size={16} aria-hidden />
              Spieler
            </p>
            <div className="mt-3">
              <BadgeGrid badges={ownBadges} />
            </div>
          </>
        )}
        <p className="t-meta-strong mt-4 flex items-center gap-2 px-4">
          <Binoculars size={16} aria-hidden />
          Fan, {plural(fanBadges.filter((b) => b.earned).length, 'Abzeichen', 'Abzeichen')} von {fanBadges.length}
        </p>
        <div className="mt-3">
          <BadgeGrid badges={fanBadges} />
        </div>
      </section>
    </div>
  )
}
