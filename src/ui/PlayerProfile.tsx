import { CaretRight } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { now } from '../domain/clock'
import { formatDateShort } from '../domain/dates'
import { Compare } from './Compare'
import { PlayerCard } from './PlayerCard'
import { bySeason, playedGames, playerBadges, playerStreak, plural, seasonLines, seasonName, seasonOf, statLine, cardRecords, teamRecords, together, totalsOf } from '../domain/player'
import { recapReady } from '../domain/recap'
import { readSkipped } from '../domain/skipped'
import { Chip } from './Chip'
import { REPORT_STATS } from '../domain/reports'
import { SPORT_LABEL, type Sport, type User } from '../domain/types'
import type { World } from '../domain/world'
import { BadgeGrid } from './BadgeGrid'
import { Collection } from './Collection'
import { SportIcon } from './SportIcon'
import { SportYear } from './SportYear'
import { Stat } from './Stat'
import { Card, CardSection } from './Card'
import { WinRing } from './WinRing'

const HISTORY = 6

type ProfileTab = 'posts' | 'badges' | 'stats'
const TABS: [ProfileTab, string][] = [
  ['posts', 'Beiträge'],
  ['badges', 'Abzeichen'],
  ['stats', 'Statistik'],
]

const OUTCOME = {
  win: { label: 'S', title: 'Sieg', cls: 'bg-win-text text-paper' },
  draw: { label: 'U', title: 'Unentschieden', cls: 'bg-surface text-ink-2' },
  loss: { label: 'N', title: 'Niederlage', cls: 'bg-surface text-ink-2' },
} as const

interface PlayerProfileProps {
  world: World
  user: User
  onOpenMatch(id: string): void
  onOpenTeam?(teamId: string): void
  /** Erscheint direkt unter der Spielerkarte, z. B. die nächsten Spiele */
  after?: React.ReactNode
  /** Beiträge der Person; mit ihnen wird das Profil in Reiter aufgeteilt */
  posts?: React.ReactNode
  /** Saison-Rückblick öffnen; nur im eigenen Profil */
  onOpenRecap?(season: number): void
  /** Eigenes Profil ohne Spiel: «Erstes Spiel posten» auf der Karte */
  onPost?(): void
}

/**
 * Profil einer Person in der Reihenfolge der Spezifikation: Spielerkarte,
 * Spiele pro Team, Spielverlauf, Sammlung als Fan, Abzeichen. Für mich und
 * für Freunde gleich; bei Freunden kommt «Gemeinsam» dazu.
 */
export function PlayerProfile({ world, user, onOpenMatch, onOpenTeam, after, posts, onOpenRecap, onPost }: PlayerProfileProps) {
  const [tab, setTab] = useState<ProfileTab>('posts')
  // Ohne Beiträge (eigenes Profil) steht alles untereinander
  const show = (t: ProfileTab) => !posts || tab === t
  const isMe = user.id === world.me.id
  const records = useMemo(() => teamRecords(world, user.id), [world, user.id])
  const games = useMemo(() => playedGames(world, user.id), [world, user.id])
  const shared = useMemo(() => (isMe ? [] : together(world, user.id)), [world, user.id, isMe])
  const [all, setAll] = useState(false)
  const ownBadges = playerBadges(world, user.id)
  const streak = playerStreak(world, user.id, now(), isMe ? readSkipped() : undefined)
  const seasons = useMemo(() => bySeason(games), [games])
  const sports = [...new Set(games.map((g) => g.info.sport))]
  const [sport, setSport] = useState<Sport | null>(null)
  const activeSport = sport ?? sports[0] ?? null
  const card = useMemo(() => cardRecords(world, user.id), [world, user.id])
  // Zur Auswahl stehen nur feste Teams; einzelne Spiele stecken in «Alle Teams»
  const sportTeams = records.filter((r) => r.sport === activeSport && r.games > 0 && !r.team.guest)
  const [teamId, setTeamId] = useState<string | null>(null)
  const season = seasons[0]?.season ?? seasonOf(now())
  const lines = activeSport
    ? seasonLines(world, games, season).filter((l) => l.sport === activeSport && (!teamId || l.team.id === teamId))
    : []
  const shownGames = all ? games : games.slice(0, HISTORY)

  return (
    <div>
      <PlayerCard user={user} records={card.teams} single={card.single} sport={records[0]?.sport} streak={streak} isMe={isMe} onOpenTeam={onOpenTeam} onPost={onPost} active={world.activities.some((a) => a.user.id === user.id)} />

      {after}

      {!isMe && !user.followed && <Compare world={world} user={user} />}

      {posts && (
        <div role="tablist" aria-label="Profil" className="sticky top-0 z-10 mt-6 flex gap-2 bg-paper px-4 pb-2 pt-1">
          {TABS.map(([key, label]) => (
            <Chip key={key} active={tab === key} onToggle={() => setTab(key)}>
              {label}
            </Chip>
          ))}
        </div>
      )}
      {posts && tab === 'posts' && posts}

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
      {activeSport && show('stats') && (
        <section className="mt-6">
          <h3 className="t-title px-5">Saison {seasonName(season)}</h3>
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
            <p className="t-meta mt-2 px-5 text-ink-2">In dieser Saison noch keine Spiele.</p>
          ) : (
            lines.map((l) => (
              <Card key={`${l.team.id}:${l.competition}`} className="mt-3 p-4">
                <p className="t-meta flex items-center gap-2 text-ink-2">
                  <SportIcon sport={l.sport} size={16} aria-hidden />
                  {l.name}, {l.competition}
                </p>
                <div className="mt-3 flex items-center gap-5">
                  <WinRing won={l.totals.won} games={l.totals.games} />
                  <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-3">
                    <Stat label={l.totals.won === 1 ? 'Sieg' : 'Siege'} value={l.totals.won} />
                    <Stat label={l.totals.lost === 1 ? 'Niederlage' : 'Niederlagen'} value={l.totals.lost} />
                    {l.totals.drawn > 0 && <Stat label="Unentschieden" value={l.totals.drawn} />}
                    {REPORT_STATS[l.sport].map((def) => (
                      <Stat key={def.key} label={def.short} value={l.totals.totals[def.key] ?? 0} />
                    ))}
                  </dl>
                </div>
              </Card>
            ))
          )}
        </section>
      )}

      {/* Spielverlauf aus den eigenen Berichten */}
      {games.length > 0 && show('stats') && (
        <section className="mt-6">
          <h3 className="t-title px-5">Spielverlauf</h3>
          {bySeason(shownGames).map((group) => (
          <div key={group.season}>
          <p className="t-meta-strong mt-3 px-5 text-ink-2">Saison {seasonName(group.season)}</p>
          <ul className="card mx-4 mt-2 divide-y divide-line overflow-hidden">
            {group.games.map((g) => {
              const o = g.outcome ? OUTCOME[g.outcome] : null
              const r = g.info.result
              const own = r ? (g.team.id === g.info.home.id ? `${r.home}:${r.away}` : `${r.away}:${r.home}`) : '–'
              const line = statLine(g.info.sport, g.entry.stats)
              return (
                <li key={g.info.match.id}>
                  <button type="button" onClick={() => onOpenMatch(g.info.match.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface">
                    <span title={o?.title} className={['t-meta-strong grid size-9 shrink-0 place-items-center rounded-md', o?.cls ?? 'bg-surface text-ink-2'].join(' ')}>
                      <span aria-hidden>{o?.label ?? '?'}</span>
                      <span className="sr-only">{o?.title ?? 'Ohne Resultat'}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="t-body-strong flex items-center gap-1 truncate">
                        gegen {g.opponent.name}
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
            <button type="button" onClick={() => setAll(!all)} className="t-meta-strong mx-5 h-11 text-ink-2 underline underline-offset-4">
              {all ? 'Weniger zeigen' : `Alle ${games.length} Spiele`}
            </button>
          )}
          <h4 className="t-title mt-6 px-5">Karriere</h4>
          {sports.map((sp) => {
            const t = totalsOf(games, sp)
            return (
              <Card key={sp} className="mt-2 p-4">
                <p className="t-meta flex items-center gap-2 text-ink-2">
                  <SportIcon sport={sp} size={16} aria-hidden />
                  {SPORT_LABEL[sp]}, {plural(seasons.filter((x) => x.games.some((g) => g.info.sport === sp)).length, 'Saison', 'Saisons')}
                </p>
                <dl className="mt-2 grid grid-cols-4 gap-x-4 gap-y-3">
                  <Stat label="Spiele" value={t.games} />
                  <Stat label="Siege" value={t.won} />
                  {REPORT_STATS[sp].slice(0, 2).map((def) => (
                    <Stat key={def.key} label={def.short} value={t.totals[def.key] ?? 0} />
                  ))}
                </dl>
              </Card>
            )
          })}
        </section>
      )}

      {/* Eigene Einträge; ohne Freundschaft sehe ich nur einen Teil, die Anzahl wäre falsch */}
      {!user.viaTeam && !user.followed && show('stats') && <SportYear world={world} user={user} />}

      {/* Gemeinsam: Spiele, an denen wir beide waren */}
      {!isMe && show('stats') && (
        <section className="mt-6">
          <h3 className="t-title px-5">Gemeinsam</h3>
          {shared.length === 0 ? (
            <p className="t-meta mt-1 px-5 text-ink-2">Ihr wart noch an keinem Spiel zusammen.</p>
          ) : (
            <ul className="card mx-4 mt-2 divide-y divide-line overflow-hidden">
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

      {/* Sammlung als Fan: bei mir im eigenen Tab, bei Freunden hier. Von Teamkollegen sehe ich keine Check-ins, also auch keine Sammlung */}
      {!isMe && !user.viaTeam && !user.followed && show('badges') && <Collection world={world} user={user} onOpenMatch={onOpenMatch} />}

      {/* Abzeichen als Spieler; die Fan-Abzeichen stehen in der Sammlung */}
      {ownBadges.length > 0 && show('badges') && (
        <CardSection title="Abzeichen als Spieler" className="py-4">
          <BadgeGrid badges={ownBadges} />
        </CardSection>
      )}
    </div>
  )
}
