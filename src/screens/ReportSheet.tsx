import { useState } from 'react'
import { formatDateShort } from '../domain/dates'
import { REPORT_STATS } from '../domain/reports'
import type { MatchInfo } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'
import { Stepper } from '../ui/Stepper'

const NOTE_MAX = 140

function Form({ info, onDone }: { info: MatchInfo; onDone(): void }) {
  const { world, saveReport } = useAppData()
  const defs = REPORT_STATS[info.sport]
  const official = info.match.result ?? null
  const [home, setHome] = useState(info.result?.home ?? 0)
  const [away, setAway] = useState(info.result?.away ?? 0)
  const [stats, setStats] = useState<Record<string, number>>(() =>
    Object.fromEntries(defs.map((def) => [def.key, info.myReport?.stats[def.key] ?? 0])),
  )
  const [note, setNote] = useState(info.myReport?.note ?? '')
  const ownTeamId = world.me.teamIds.includes(info.away.id) && !world.me.teamIds.includes(info.home.id) ? info.away.id : info.home.id

  async function share() {
    const text = note.trim()
    await saveReport(info.match.id, {
      stats,
      ...(text ? { note: text } : {}),
      ...(official ? {} : { result: { home, away } }),
    })
    onDone()
  }

  const sides = [
    { team: info.home, value: home, set: setHome },
    { team: info.away, value: away, set: setAway },
  ]

  return (
    <>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
        <p className="t-meta flex items-center gap-2 text-ink-2">
          <SportIcon sport={info.sport} size={20} aria-hidden />
          {formatDateShort(info.start)}, {info.venue.name}
        </p>
        <h2 className="t-display mt-2">Spielbericht</h2>

        <h3 className="t-title mt-8">Resultat</h3>
        <ul className="mt-1 divide-y divide-line">
          {sides.map(({ team, value, set }) => (
            <li key={team.id} className="flex min-h-16 items-center justify-between gap-4 py-2">
              <span className={['min-w-0 truncate', team.id === ownTeamId ? 't-body-strong' : 't-body'].join(' ')}>{team.name}</span>
              {official ? (
                <span className="t-title tabular">{value}</span>
              ) : (
                <Stepper label={`Tore ${team.name}`} value={value} onChange={set} />
              )}
            </li>
          ))}
        </ul>

        <h3 className="t-title mt-8">Deine Werte</h3>
        <ul className="mt-1 divide-y divide-line">
          {defs.map((def) => (
            <li key={def.key} className="flex min-h-16 items-center justify-between gap-4 py-2">
              <span className="t-body">{def.label}</span>
              <Stepper
                label={def.label}
                value={stats[def.key]}
                step={def.step}
                onChange={(value) => setStats((prev) => ({ ...prev, [def.key]: value }))}
              />
            </li>
          ))}
        </ul>

        <div className="mt-8 flex items-baseline justify-between">
          <h3 id="report-note" className="t-title">
            Notiz
          </h3>
          <span className="t-meta tabular text-ink-2">
            {note.length} von {NOTE_MAX}
          </span>
        </div>
        <textarea
          aria-labelledby="report-note"
          aria-describedby="report-note-hint"
          value={note}
          maxLength={NOTE_MAX}
          rows={3}
          onChange={(e) => setNote(e.target.value)}
          className="t-body mt-3 block w-full resize-none rounded-md bg-surface px-3 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
        />
        <p id="report-note-hint" className="t-meta mt-2 text-ink-2">
          Freiwillig. Deine Freunde sehen den Bericht im Feed.
        </p>
      </div>
      <div className="shrink-0 border-t border-line bg-paper px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        <Button variant="primary" onClick={share}>
          {info.myReport ? 'Änderungen speichern' : 'Spielbericht teilen'}
        </Button>
      </div>
    </>
  )
}

/** Erfassen des eigenen Spielberichts: Resultat, persönliche Werte, Notiz */
export function ReportSheet() {
  const { world } = useAppData()
  const { reportMatchId, closeReport } = useUi()
  const current = reportMatchId ? (world.matchById.get(reportMatchId) ?? null) : null

  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<MatchInfo | null>(current)
  if (current && current.match.id !== last?.match.id) setLast(current)
  const info = current ?? last
  if (!info) return null

  return (
    <Sheet open={current !== null} onClose={closeReport} label={`Spielbericht ${info.home.name} gegen ${info.away.name}`} bare>
      <Form key={info.match.id} info={info} onDone={closeReport} />
    </Sheet>
  )
}
