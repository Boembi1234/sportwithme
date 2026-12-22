import { problemOf } from '../domain/rules'
import { Camera, Gear, Plus } from '@phosphor-icons/react'
import { showToast } from '../ui/Feedback'
import { useRef, useState } from 'react'
import { now } from '../domain/clock'
import { importMessage } from '../domain/calendarImport'
import { formatDateShort, formatDayHeading, formatTime } from '../domain/dates'
import { shrinkPhoto } from '../domain/photo'
import { outcome } from '../domain/reports'
import { leagueTable, seasonRecord, teamLink, teamMatches } from '../domain/team'
import { leagueName, type Team } from '../domain/types'
import { leagueText } from '../ui/MatchCard'
import type { World } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { MatchRow } from '../ui/MatchRow'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'
import { Stat } from '../ui/Stat'
import { TeamBadge } from '../ui/TeamBadge'
import { shareLink } from '../ui/share'
import { TEAM_COLORS, TeamLook } from '../ui/TeamLook'
import { useLeaveTeam } from './Teams'


const title = (team: Team) => [team.name, team.label].filter(Boolean).join(' ')

/** Name, Zusatz, Farbe und Wappen; das ändern alle im Team */
function EditSheet({ team, open, onClose }: { team: Team; open: boolean; onClose(): void }) {
  const { updateTeam } = useAppData()
  const [name, setName] = useState(team.name)
  const [label, setLabel] = useState(team.label ?? '')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const file = useRef<HTMLInputElement>(null)
  async function run(task: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await task()
    } catch (error) {
      setProblem(problemOf(error, 'Das hat nicht geklappt. Versuch es nochmals.'))
    }
    setBusy(false)
  }
  return (
    <Sheet open={open} onClose={onClose} label="Team bearbeiten">
      <div className="px-4 pb-8">
        <h2 className="t-display">Team bearbeiten</h2>
        <div className="mt-6 flex items-center gap-4">
          <TeamBadge name={team.name} crestUrl={team.crestUrl} color={team.color} size={64} />
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const chosen = e.target.files?.[0]
              e.target.value = ''
              if (chosen) await run(async () => updateTeam(team.id, { crest: await shrinkPhoto(chosen, 256) }))
            }}
          />
          <div className="flex flex-col">
            <button type="button" disabled={busy} onClick={() => file.current?.click()} className="t-body-strong flex h-11 items-center gap-2">
              <Camera size={20} aria-hidden /> {team.crestUrl ? 'Anderes Wappen' : 'Wappen hochladen'}
            </button>
            {team.crestUrl && (
              <button type="button" onClick={() => run(() => updateTeam(team.id, { crest: null }))} className="t-meta h-8 text-left text-ink-2">
                Wappen entfernen
              </button>
            )}
          </div>
        </div>
        <p className="t-meta-strong mt-6">Vereinsfarbe</p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Vereinsfarbe">
          {TEAM_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Farbe ${c}`}
              aria-pressed={team.color === c}
              onClick={() => run(() => updateTeam(team.id, { color: team.color === c ? null : c }))}
              style={{ backgroundColor: c }}
              className={['size-11 rounded-full', team.color === c ? 'ring-2 ring-ink ring-offset-2' : ''].join(' ')}
            />
          ))}
        </div>
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await updateTeam(team.id, { name, label })
              onClose()
            })
          }}
        >
          <label className="block">
            <span className="t-meta-strong">Verein</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="t-body mt-2 h-12 w-full rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink" />
          </label>
          <label className="mt-4 block">
            <span className="t-meta-strong">Team, z. B. Herren 2</span>
            <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} className="t-body mt-2 h-12 w-full rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink" />
          </label>
          {problem && (
            <p role="alert" className="t-meta mt-3 text-fan-text">
              {problem}
            </p>
          )}
          <Button type="submit" variant="primary" className="mt-6" disabled={busy || !name.trim()}>
            Speichern
          </Button>
        </form>
      </div>
    </Sheet>
  )
}

/** Verbundener Kalender: Stand des Abgleichs, sofort abgleichen, Link ersetzen */
function CalendarStatus({ team }: { team: Team }) {
  const { syncCalendar } = useAppData()
  const { openTeamFlow } = useUi()
  const [busy, setBusy] = useState(false)
  const synced = team.calendarSyncedAt ? new Date(team.calendarSyncedAt) : null
  const text = synced ? `Zuletzt abgeglichen: ${formatDayHeading(synced, now())}, ${formatTime(synced)}.` : 'Noch nicht abgeglichen.'
  return (
    <>
      {team.calendarFailed ? (
        <p role="status" className="t-meta text-fan-text">
          Der Kalender lässt sich gerade nicht abgleichen. {text} Bleibt es so, ersetz den Link.
        </p>
      ) : (
        <p className="t-meta text-ink-2">Die Spiele kommen aus dem Kalender. {text}</p>
      )}
      <Button
        className="mt-2"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            const result = await syncCalendar(team.id)
            showToast(result.failed ? 'Der Kalender lässt sich gerade nicht abgleichen.' : importMessage({ ...result, halls: 0 }))
          } catch {
            showToast('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
          }
          setBusy(false)
        }}
      >
        {busy ? 'Einen Moment …' : 'Jetzt abgleichen'}
      </Button>
      <Button variant="quiet" onClick={() => openTeamFlow({ teamId: team.id, step: 'import' })}>
        Kalender-Link ersetzen
      </Button>
    </>
  )
}

export function TeamBody({ team, world }: { team: Team; world: World }) {
  const { setMyTeam } = useAppData()
  const { openMatch, openTeamFlow, closeTeamFlow, closeTeam } = useUi()
  const leave = useLeaveTeam()
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const at = now()
  const league = world.leagues.find((l) => l.id === team.leagueId)
  // Ein einzelnes Spiel (Plausch, Firmenliga) ist kein Team zum Beitreten oder Verwalten
  const member = !team.guest && world.me.teamIds.includes(team.id)
  const record = seasonRecord(world, team.id, at)
  const { upcoming, played } = teamMatches(world, team.id, at)
  // Teams ohne bekannte Liga teilen sich keine Tabelle
  const table = league && leagueName(league) ? leagueTable(world, league.id, at) : []

  return (
    <>
      <div className="px-4 pt-4" style={team.color ? { borderTop: `8px solid ${team.color}` } : undefined}>
        <div className="flex items-center gap-4">
          <TeamBadge name={team.name} crestUrl={team.crestUrl} color={team.color} size={64} />
          <div className="min-w-0 flex-1">
            <h2 className="t-display text-balance">{title(team)}</h2>
            {league && (
              <p className="t-meta flex items-center gap-1 text-ink-2">
                <SportIcon sport={league.sport} size={16} aria-hidden />
                {leagueText(league)}
              </p>
            )}
          </div>
          {member && (
            <button type="button" aria-label="Team bearbeiten" onClick={() => setEditing(true)} className="grid size-11 shrink-0 place-items-center rounded-full active:bg-surface">
              <Gear size={24} aria-hidden />
            </button>
          )}
        </div>
        {!member && !team.guest && (
          <Button
            variant="primary"
            className="mt-4"
            onClick={async () => {
              await setMyTeam(team.id, true)
              // Die Teamsuche darunter hat ihren Zweck erfüllt
              closeTeamFlow()
              showToast(`Du spielst jetzt bei ${title(team)}. Die Spiele des Teams sind deine.`)
            }}
          >
            Ich spiele hier
          </Button>
        )}
      </div>

      {record.played > 0 && (
        <dl className="mx-4 mt-6 flex gap-4 border-y border-line py-3">
          <Stat label="Spiele" value={record.played} />
          <Stat label="Siege" value={record.won} />
          <Stat label="Unentsch." value={record.drawn} />
          <Stat label="Niederl." value={record.lost} />
        </dl>
      )}

      {(upcoming.length > 0 || member) && (
        <>
          <h3 className="t-title mt-8 px-4">Spielplan</h3>
          <p className="t-meta px-4 text-ink-2">
            {upcoming.length === 0
              ? team.calendarUrl
                ? 'Im Kalender stehen gerade keine kommenden Spiele.'
                : 'Noch keine kommenden Spiele. Wer den Spielplan holt, holt ihn für das ganze Team.'
              : upcoming.length === 1
                ? '1 kommendes Spiel'
                : `${upcoming.length} kommende Spiele`}
          </p>
          {upcoming.slice(0, 3).map((info) => (
            <MatchRow key={info.match.id} info={info} detailed showDate onSelect={() => openMatch(info.match.id)} />
          ))}
          {upcoming.length > 3 && <p className="t-meta mt-2 px-4 text-ink-2">Alle {upcoming.length} findest du im Tab Spiele.</p>}
          {member && (
            <div className="mt-4 flex flex-col gap-1 px-4">
              {team.calendarUrl ? (
                <CalendarStatus team={team} />
              ) : (
                <>
                  <Button variant="primary" onClick={() => openTeamFlow({ teamId: team.id, step: 'import' })}>
                    Spielplan holen
                  </Button>
                  <Button variant="quiet" icon={<Plus size={20} aria-hidden />} onClick={() => openTeamFlow({ teamId: team.id, step: 'fixture' })}>
                    Einzelnes Spiel hinzufügen
                  </Button>
                </>
              )}
            </div>
          )}
        </>
      )}

      {played.some((m) => m.result) && (
        <>
          <h3 className="t-title mt-8 px-4">Resultate</h3>
          <ul className="mt-1">
            {played
              .filter((m) => m.result)
              .slice(0, 5)
              .map((info) => {
                const o = outcome(info, team.id)
                const opponent = info.home.id === team.id ? info.away : info.home
                return (
                  <li key={info.match.id}>
                    <button type="button" onClick={() => openMatch(info.match.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface">
                      <span
                        aria-label={o === 'win' ? 'Sieg' : o === 'loss' ? 'Niederlage' : 'Unentschieden'}
                        className={['t-meta-strong grid size-7 shrink-0 place-items-center rounded-sm', o === 'win' ? 'bg-win-text text-paper' : 'bg-surface text-ink-2'].join(' ')}
                      >
                        {o === 'win' ? 'S' : o === 'loss' ? 'N' : 'U'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="t-body-strong block truncate">{info.home.id === team.id ? `gegen ${opponent.name}` : `bei ${opponent.name}`}</span>
                        <span className="t-meta block text-ink-2">{formatDateShort(info.start)}</span>
                      </span>
                      <span className="t-title tabular">
                        {info.result!.home}:{info.result!.away}
                      </span>
                    </button>
                  </li>
                )
              })}
          </ul>
        </>
      )}

      {table.length >= 2 && table.some((r) => r.team.id === team.id) && (
        <>
          <h3 className="t-title mt-8 px-4">Tabelle</h3>
          <p className="t-meta px-4 text-ink-2">Aus den Resultaten, die in Sportwithme erfasst sind</p>
          <table className="mt-2 w-full">
            <thead>
              <tr className="t-caption text-ink-2">
                <th className="w-8 py-1 pl-4 text-left font-normal">#</th>
                <th className="py-1 text-left font-normal">Team</th>
                <th className="w-8 py-1 text-right font-normal">Sp</th>
                <th className="w-12 py-1 text-right font-normal">Tore</th>
                <th className="w-10 py-1 pr-4 text-right font-normal">Pkt</th>
              </tr>
            </thead>
            <tbody>
              {table.map((row, i) => (
                <tr key={row.team.id} className={['t-meta tabular border-t border-line', row.team.id === team.id ? 'font-semibold' : ''].join(' ')}>
                  <td className="py-2 pl-4">{i + 1}</td>
                  <td className="max-w-0 truncate py-2">{row.team.name}</td>
                  <td className="py-2 text-right">{row.played}</td>
                  <td className="py-2 text-right">
                    {row.goalsFor}:{row.goalsAgainst}
                  </td>
                  <td className="py-2 pr-4 text-right">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* Farbe und Wappen fehlen noch: unten, damit der Spielplan zuerst kommt */}
      {member && !team.color && (
        <div className="px-4">
          <TeamLook team={team} />
        </div>
      )}

      {member && (
        <div className="mt-8 flex flex-col gap-1 border-t border-line px-4 pt-6">
          <Button
            onClick={async () => {
              setNote(await shareLink(`Wir sind auf Sportwithme: ${title(team)}. Komm ins Team, dann sehen deine Freunde, wann wir spielen.`, teamLink(team)))
            }}
          >
            Mitspieler einladen
          </Button>
          {note && (
            <p role="status" className="t-meta mt-1 break-all text-ink-2">
              {note}
            </p>
          )}
          <Button
            variant="quiet"
            onClick={async () => {
              if (await leave(team)) closeTeam()
            }}
          >
            Team verlassen
          </Button>
        </div>
      )}
      <div className="h-8" />

      {member && <EditSheet key={`${team.id}-${team.name}-${team.label}`} team={team} open={editing} onClose={() => setEditing(false)} />}
    </>
  )
}

/** Teamseite über einem anderen Screen, z. B. aus einem Spiel oder über /team/:id */
export function TeamSheet() {
  const { world } = useAppData()
  const { teamPageId, closeTeam } = useUi()
  const team = teamPageId ? world.teams.find((t) => t.id === teamPageId) : undefined
  if (!team) return null
  return (
    <Sheet open onClose={closeTeam} label={title(team)}>
      <div className="-mt-4">
        <TeamBody team={team} world={world} />
      </div>
    </Sheet>
  )
}
