import { Medal, Ranking, ShareNetwork, UsersThree } from '@phosphor-icons/react'
import { color as tk } from '../design/palette'
import { useEffect, useState } from 'react'
import { audienceText, rankMove, rankText } from '../domain/benefit'
import { now } from '../domain/clock'
import { formatDateShort, formatTime } from '../domain/dates'
import { mainStat, playedGames, playerStreak, plural, seasonOf } from '../domain/player'
import { outcome, REPORT_STATS } from '../domain/reports'
import { readSkipped } from '../domain/skipped'
import type { MatchInfo, World } from '../domain/world'
import { useAppData } from '../state/AppData'
import { Button } from '../ui/Button'
import { useCountUp } from '../ui/useCountUp'

const MILESTONES = [1, 5, 10, 25, 50, 100]
const GOALS = [1, 5, 10, 25, 50, 100, 200]
const STEP_MS = 220

/** Schwarz oder Weiss, je nachdem, was auf der Teamfarbe besser lesbar ist (≥ 4,5:1) */
export function inkOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return '#ffffff'
  const n = parseInt(m[1], 16)
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const l = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  return (1.05 / (l + 0.05)) >= 4.5 ? '#ffffff' : '#000000'
}

/** Resultat aus Sicht meines Teams: «3:2» */
export function ownScore(info: MatchInfo, teamId: string): string | null {
  const r = info.result
  if (!r) return null
  return teamId === info.home.id ? `${r.home}:${r.away}` : `${r.away}:${r.home}`
}

interface Highlight {
  id: string
  title: string
}

function highlights(world: World, info: MatchInfo, teamId: string, stats: Record<string, number>): Highlight[] {
  const list: Highlight[] = []
  const all = playedGames(world, world.me.id)
  const games = all.filter((g) => g.team.id === teamId)
  // Schon mit einem anderen Team gepostet: dann ist es nicht das erste Resultat überhaupt
  const elsewhere = all.some((g) => g.team.id !== teamId)
  const count = games.some((g) => g.info.match.id === info.match.id) ? games.length : games.length + 1
  if ((stats.goals ?? 0) >= 3) list.push({ id: 'hattrick', title: stats.goals === 3 ? 'Hattrick' : `${stats.goals} Tore in einem Spiel` })
  const earlier = games.filter((g) => g.info.match.id !== info.match.id)
  const best = REPORT_STATS[info.sport].find((def) => {
    const value = stats[def.key] ?? 0
    return value > 0 && earlier.length > 0 && def.key !== 'penalty' && def.key !== 'cards' && earlier.every((g) => (g.entry.stats[def.key] ?? 0) < value)
  })
  if (best && !(best.key === 'goals' && (stats.goals ?? 0) >= 3)) list.push({ id: 'best', title: `Saisonbestwert: ${plural(stats[best.key], best.one, best.label)}` })
  // Ein einzelnes Spiel (Plausch, Firmenliga) ist kein Team mit eigener Zählung
  const single = Boolean(world.teams.find((t) => t.id === teamId)?.guest)
  if (MILESTONES.includes(count) && !(single && elsewhere)) list.push({ id: 'milestone', title: count === 1 ? (elsewhere ? 'Erstes Spiel mit diesem Team' : 'Dein erstes Resultat') : `${count}. Spiel mit diesem Team` })
  return list
}

/** Nächstes Ziel in der Hauptstatistik der Saison: «Noch 1 Tor bis 10 Tore» */
function nextGoal(world: World, info: MatchInfo, stats: Record<string, number>) {
  const def = mainStat(info.sport)
  const season = seasonOf(info.start)
  const games = playedGames(world, world.me.id).filter((g) => g.info.sport === info.sport && seasonOf(g.info.start) === season)
  const earlier = games.filter((g) => g.info.match.id !== info.match.id).reduce((sum, g) => sum + (g.entry.stats[def.key] ?? 0), 0)
  const total = earlier + (stats[def.key] ?? 0)
  const target = GOALS.find((g) => g > total)
  if (!target) return null
  return { def, total, target, text: `Noch ${plural(target - total, def.one, def.label)} bis ${target} ${def.label} in dieser Saison` }
}

function StatCount({ value, label, delay, run }: { value: number; label: string; delay: number; run: boolean }) {
  const shown = useCountUp(value, run, delay)
  return (
    <div className={run ? 'pop-in' : ''} style={{ animationDelay: `${delay}ms` }}>
      <dd className="t-numeral tabular">{shown}</dd>
      <dt className="t-meta opacity-80">{label}</dt>
    </div>
  )
}

/**
 * Feiermoment nach dem eigenen Resultat: Resultat gross in Teamfarbe, Werte
 * zählen hoch, die Serie springt um eins, Besonderes setzt als Abzeichen auf.
 * Nach einer Niederlage derselbe Ablauf, aber nüchtern.
 */
export function Celebration({
  info,
  teamId,
  stats,
  queued,
  onShare,
  onClose,
}: {
  info: MatchInfo
  teamId: string
  stats: Record<string, number>
  queued: boolean
  onShare(): void
  onClose(): void
}) {
  const { world } = useAppData()
  const fresh = world.matchById.get(info.match.id) ?? info
  const team = world.teams.find((t) => t.id === teamId)
  const opponent = teamId === fresh.home.id ? fresh.away : fresh.home
  const ended = outcome(fresh, teamId)
  const win = ended === 'win'
  const loss = ended === 'loss'
  const bg = team?.color ?? tk('ink')
  const fg = inkOn(bg)
  const score = ownScore(fresh, teamId)
  const streak = playerStreak(world, world.me.id, now(), readSkipped())
  const [streakShown, setStreakShown] = useState(Math.max(0, streak - 1))
  const items = highlights(world, fresh, teamId, stats)
  const goal = nextGoal(world, fresh, stats)
  const shownStats = REPORT_STATS[fresh.sport].filter((d) => (stats[d.key] ?? 0) !== 0 && d.key !== 'penalty' && d.key !== 'cards')
  const next = world.matches.filter((i) => i.ownMatch && i.start > now()).sort((a, b) => a.start.getTime() - b.start.getTime())[0]
  const run = !loss
  const move = rankMove(world, fresh, stats, now())
  const audience = audienceText(world.friends.filter((u) => !u.followed).map((u) => u.name.split(' ')[0]))
  const streakAt = 300 + (shownStats.length + 1) * STEP_MS

  useEffect(() => {
    if (win) navigator.vibrate?.(30)
    const timer = window.setTimeout(() => setStreakShown(streak), streakAt)
    return () => window.clearTimeout(timer)
  }, [win, streak, streakAt])

  const headline = win ? `Sieg gegen ${opponent.name}` : loss ? `Niederlage gegen ${opponent.name}` : ended === 'draw' ? `Unentschieden gegen ${opponent.name}` : `Gegen ${opponent.name}`
  const tone = win
    ? "Das zählt."
    : loss
      ? `Abgehakt.${next ? ` Nächstes Spiel: ${formatDateShort(next.start)}, ${formatTime(next.start)}.` : ''}`
      : ended === 'draw'
        ? 'Punkt geteilt.'
        : 'Gepostet.'
  const spoken = [
    headline,
    score,
    ...shownStats.map((d) => plural(stats[d.key], d.one, d.label)),
    streak >= 2 ? `${streak} Spiele am Stück gepostet` : '',
    ...items.map((i) => i.title),
    move ? rankText(move) : '',
    audience,
  ]
    .filter(Boolean)
    .join('. ')

  return (
    <>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto" style={{ background: bg, color: fg }}>
        <p className="sr-only" aria-live="polite">
          {spoken}
        </p>
        <div aria-hidden className="px-4 pb-8 pt-6">
          <p className="t-body-strong opacity-80">{headline}</p>
          {score && <p className={['t-score mt-2', run ? 'pop-in' : ''].join(' ')}>{score}</p>}
          <p className="t-title mt-2">{tone}</p>
          {queued && <p className="t-meta mt-2 opacity-80">Offline gespeichert. Wird gesendet, sobald du wieder Netz hast.</p>}

          {shownStats.length > 0 && (
            <dl className="mt-8 flex gap-8">
              {shownStats.map((d, i) => (
                <StatCount key={d.key} value={stats[d.key]} label={stats[d.key] === 1 ? d.one : d.label} delay={300 + i * STEP_MS} run={run} />
              ))}
            </dl>
          )}

          {streak >= 1 && (
            <div className="mt-8 flex items-baseline gap-3">
              <span key={streakShown} className={['t-numeral tabular', run && streakShown === streak ? 'pop-in' : ''].join(' ')}>
                {streakShown}
              </span>
              <span className="t-body-strong">{streak === 1 ? 'Spiel gepostet' : 'Spiele am Stück gepostet'}</span>
            </div>
          )}

          {items.length > 0 && (
            <ul className="mt-8 flex flex-col gap-3">
              {items.map((item, i) => (
                <li
                  key={item.id}
                  className={['flex items-center gap-3', run ? 'stamp-in' : ''].join(' ')}
                  style={{ animationDelay: `${streakAt + 200 + i * STEP_MS}ms` }}
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-full" style={{ background: fg, color: bg }}>
                    <Medal size={24} weight="fill" />
                  </span>
                  <span className="t-body-strong">{item.title}</span>
                </li>
              ))}
            </ul>
          )}

          {goal && (
            <div className="mt-8">
              <p className="t-meta opacity-80">{goal.text}</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full" style={{ background: `${fg}33` }}>
                <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.round((goal.total / goal.target) * 100)}%`, background: fg }} />
              </div>
            </div>
          )}

          {/* Was das Resultat bewirkt: Platz in der Crew und wer es sieht */}
          <ul className="mt-8 flex flex-col gap-4 border-t pt-6" style={{ borderColor: `${fg}33` }}>
            {move && (
              <li className="flex items-start gap-3">
                <Ranking size={24} aria-hidden className="shrink-0" />
                <span className={move.place < move.before ? 't-body-strong' : 't-body'}>{rankText(move)}</span>
              </li>
            )}
            <li className="flex items-start gap-3">
              <UsersThree size={24} aria-hidden className="shrink-0" />
              <span className="t-body">{audience}</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="flex shrink-0 gap-2 border-t border-line bg-paper px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        <Button variant="secondary" onClick={onClose}>
          Fertig
        </Button>
        <Button variant="primary" icon={<ShareNetwork size={20} aria-hidden />} onClick={onShare}>
          Teilen
        </Button>
      </div>
    </>
  )
}
