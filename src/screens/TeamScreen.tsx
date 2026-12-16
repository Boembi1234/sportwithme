import { CaretRight, Plus } from '@phosphor-icons/react'
import { now } from '../domain/clock'
import { formatDateShort } from '../domain/dates'
import { isOver, pendingReport } from '../domain/reports'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { AvatarStack } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { MatchRow } from '../ui/MatchRow'
import { Screen } from '../ui/Screen'
import { SportIcon } from '../ui/SportIcon'
import { teamTitle } from './TeamFlow'

const NEXT = 3

/** Selber spielen: eigene Teams mit Spielplan, Spielberichten und Teamkollegen */
export function TeamScreen() {
  const { world } = useAppData()
  const { openMatch, openReport, openTeamFlow } = useUi()
  const at = now()
  const pending = pendingReport(world, at)
  const leagues = new Map(world.leagues.map((l) => [l.id, l]))

  return (
    <Screen
      title="Team"
      action={
        <button type="button" aria-label="Team hinzufügen" onClick={() => openTeamFlow({ teamId: null })} className="-mr-2 grid size-11 place-items-center rounded-full active:bg-surface">
          <Plus size={24} aria-hidden />
        </button>
      }
    >
      {pending && (
        <div className="mt-3 border-b border-line px-4 pb-4">
          <p className="t-body-strong">Dein Spiel ist vorbei</p>
          <p className="t-meta text-ink-2">
            {pending.home.name} gegen {pending.away.name}, {formatDateShort(pending.start)}
          </p>
          <Button variant="primary" className="mt-3" onClick={() => openReport(pending.match.id)}>
            Spielbericht schreiben
          </Button>
        </div>
      )}

      {world.myTeams.length === 0 && (
        <div className="mt-6 px-4">
          <p className="t-body">Spielst du selbst? Füge dein Team hinzu. Dann siehst du hier deinen Spielplan, und deine Crew sieht, wo du spielst.</p>
          <Button variant="primary" className="mt-4" onClick={() => openTeamFlow({ teamId: null })}>
            Team hinzufügen
          </Button>
        </div>
      )}

      {world.myTeams.map((team) => {
        const league = leagues.get(team.leagueId)!
        const games = world.matches
          .filter((info) => (info.home.id === team.id || info.away.id === team.id) && !isOver(info, at))
          .sort((a, b) => a.start.getTime() - b.start.getTime())
        const mates = world.friends.filter((u) => u.teamIds.includes(team.id))
        return (
          <section key={team.id} className="mt-6">
            <button type="button" onClick={() => openTeamFlow({ teamId: team.id })} className="flex min-h-16 w-full items-center gap-3 px-4 text-left active:bg-surface">
              <SportIcon sport={league.sport} size={24} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="t-title block truncate">{teamTitle(team)}</span>
                <span className="t-meta block truncate text-ink-2">
                  {league.name}
                  {mates.length > 0 && `, mit ${mates.map((u) => u.name.split(' ')[0]).join(', ')}`}
                </span>
              </span>
              {mates.length > 0 && <AvatarStack size={24} people={mates.map((user) => ({ user, playing: true }))} />}
              <CaretRight size={20} aria-hidden className="shrink-0 text-ink-3" />
            </button>
            {games.length === 0 ? (
              <p className="t-meta px-4 text-ink-2">Kein Spiel angesetzt. Tippe auf das Team, um den Spielplan zu importieren.</p>
            ) : (
              games.slice(0, NEXT).map((info) => <MatchRow key={info.match.id} info={info} showDate detailed onSelect={() => openMatch(info.match.id)} />)
            )}
            {games.length > NEXT && (
              <button type="button" className="t-meta-strong flex h-11 items-center px-4" onClick={() => openTeamFlow({ teamId: team.id })}>
                Ganzer Spielplan, {games.length} Spiele
              </button>
            )}
          </section>
        )
      })}
      <div className="h-8" />
    </Screen>
  )
}
