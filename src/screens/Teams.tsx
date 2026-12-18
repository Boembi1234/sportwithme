import { Plus } from '@phosphor-icons/react'
import { useState } from 'react'
import { now } from '../domain/clock'
import { teamMatches } from '../domain/team'
import { leagueName, SPORT_LABEL, type Team } from '../domain/types'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { confirmAction, showToast } from '../ui/Feedback'
import { Sheet } from '../ui/Sheet'
import { TeamBadge } from '../ui/TeamBadge'

const title = (team: Team) => [team.name, team.label].filter(Boolean).join(' ')

/** Rückfrage und Austritt; die Rückmeldung bietet «Rückgängig» an */
export function useLeaveTeam() {
  const { setMyTeam } = useAppData()
  return async (team: Team): Promise<boolean> => {
    const sure = await confirmAction({
      title: `${title(team)} verlassen?`,
      text: 'Die Spiele des Teams sind dann nicht mehr deine. Was du schon gepostet hast, bleibt in deinem Verlauf.',
      action: 'Verlassen',
    })
    if (!sure) return false
    await setMyTeam(team.id, false)
    showToast(`${title(team)} verlassen.`, () => void setMyTeam(team.id, true))
    return true
  }
}

/** Meine Teams: wo ich fest spiele, mit Spielplan-Stand und «Verlassen» */
export function TeamsSheet() {
  const { world } = useAppData()
  const { teamsOpen, closeTeams, openTeam, openTeamFlow } = useUi()
  const leave = useLeaveTeam()
  const [busy, setBusy] = useState<string | null>(null)
  const at = now()
  const teams = world.myTeams

  return (
    <Sheet open={teamsOpen} onClose={closeTeams} label="Meine Teams">
      <div className="px-4 pb-8">
        <h2 className="t-display">Meine Teams</h2>
        <p className="t-meta mt-1 text-ink-2">
          {teams.length === 0 ? 'Füge das Team hinzu, in dem du fest spielst. Sein Spielplan wird zu deinem.' : 'Hier spielst du fest. Einzelne Spiele wie ein Plauschturnier brauchen kein Team.'}
        </p>
        <Button variant="primary" className="mt-4" icon={<Plus size={20} aria-hidden />} onClick={() => openTeamFlow({ teamId: null })}>
          Team hinzufügen
        </Button>
        {teams.length > 0 && (
          <ul className="mt-4">
            {teams.map((team) => {
              const league = world.leagues.find((l) => l.id === team.leagueId)
              const upcoming = teamMatches(world, team.id, at).upcoming.length
              return (
                <li key={team.id} className="flex min-h-16 items-center gap-3 border-b border-line py-2">
                  <button type="button" onClick={() => openTeam(team.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-70">
                    <TeamBadge name={team.name} crestUrl={team.crestUrl} color={team.color} />
                    <span className="min-w-0 flex-1">
                      <span className="t-body-strong block truncate">{title(team)}</span>
                      <span className="t-meta block truncate text-ink-2">{[league && SPORT_LABEL[league.sport], leagueName(league)].filter(Boolean).join(', ')}</span>
                      <span className="t-meta block truncate text-ink-2">
                        {upcoming === 0 ? 'Kein Spielplan' : upcoming === 1 ? 'Spielplan: 1 kommendes Spiel' : `Spielplan: ${upcoming} kommende Spiele`}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busy === team.id}
                    onClick={async () => {
                      setBusy(team.id)
                      try {
                        await leave(team)
                      } catch {
                        showToast('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
                      }
                      setBusy(null)
                    }}
                    aria-label={`${title(team)} verlassen`}
                    className="t-meta-strong min-h-11 shrink-0 rounded-full bg-surface px-4 text-ink active:bg-line"
                  >
                    {busy === team.id ? '…' : 'Verlassen'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Sheet>
  )
}
