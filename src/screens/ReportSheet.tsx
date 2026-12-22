import { problemOf } from '../domain/rules'
import { tournamentOf } from '../domain/matchday'
import { confirmAction } from '../ui/Feedback'
import { Camera, Check, Trash } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { formatDateShort } from '../domain/dates'
import { shrinkPhoto } from '../domain/photo'
import { REPORT_STATS } from '../domain/reports'
import { account } from '../data'
import type { MatchInfo } from '../domain/world'
import { useAppData } from '../state/AppData'
import { Celebration } from './Celebration'
import { useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { SportIcon } from '../ui/SportIcon'
import { Stepper } from '../ui/Stepper'

const NOTE_MAX = 140

/** Zahlenfeld für Tore: Ziffern-Tastatur statt Plus und Minus */
function ScoreInput({ label, value, onChange }: { label: string; value: string; onChange(value: string): void }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={label}
      value={value}
      placeholder="0"
      onFocus={(e) => e.target.select()}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 3))}
      className="t-title tabular h-12 w-20 rounded-md bg-surface text-center outline-none focus-visible:ring-2 focus-visible:ring-ink"
    />
  )
}

function Form({ info, onDone }: { info: MatchInfo; onDone(): void }) {
  const { world, saveReport, deleteReport } = useAppData()
  const { openShare } = useUi()
  const [posted, setPosted] = useState(false)
  const [queuedNow, setQueuedNow] = useState(false)
  const defs = REPORT_STATS[info.sport]
  const official = info.match.result ?? null
  const [home, setHome] = useState(info.result ? String(info.result.home) : '')
  const [away, setAway] = useState(info.result ? String(info.result.away) : '')
  const [stats, setStats] = useState<Record<string, number>>(() =>
    Object.fromEntries(defs.map((def) => [def.key, info.myReport?.stats[def.key] ?? 0])),
  )
  const [note, setNote] = useState(info.myReport?.note ?? '')
  const [photo, setPhoto] = useState(info.myReport?.photo)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const ownTeamId = world.me.teamIds.includes(info.away.id) && !world.me.teamIds.includes(info.home.id) ? info.away.id : info.home.id

  async function share() {
    const text = note.trim()
    const h = Number(home || 0)
    const a = Number(away || 0)
    const own = ownTeamId === info.home.id ? h : a
    if ((home !== '' || away !== '' || official) && (stats.goals ?? 0) > own) {
      setProblem(`Du hast mehr Tore eingetragen, als dein Team geschossen hat (${own}). Prüfe Resultat und Tore.`)
      return
    }
    if (!official && home === '' && away === '' && !(await confirmAction({ title: 'Das Resultat steht auf 0:0. So posten?', action: 'Posten' }))) return
    setSaving(true)
    setProblem('')
    try {
      await saveReport(info.match.id, {
        stats,
        ...(text ? { note: text } : {}),
        ...(photo ? { photo } : {}),
        ...(official ? {} : { result: { home: h, away: a } }),
      })
      // Ohne Netz liegt der Bericht in der Warteschlange
      setQueuedNow(Boolean(account) && !navigator.onLine)
      setPosted(true)
    } catch (error) {
      setProblem(problemOf(error, 'Das Resultat liess sich nicht speichern. Prüfe die Verbindung und versuch es nochmals.'))
    }
    setSaving(false)
  }

  async function remove() {
    if (!(await confirmAction({ title: 'Deinen Post zu diesem Spiel löschen?', text: 'Resultat, Werte, Foto und Notiz verschwinden aus dem Feed.', action: 'Löschen' }))) return
    setSaving(true)
    try {
      await deleteReport(info.match.id)
      onDone()
    } catch {
      setProblem('Der Post liess sich nicht löschen. Prüfe die Verbindung und versuch es nochmals.')
    }
    setSaving(false)
  }

  if (posted)
    return (
      <Celebration
        info={info}
        teamId={ownTeamId}
        stats={stats}
        queued={queuedNow}
        onShare={() => {
          onDone()
          openShare(info.match.id)
        }}
        onClose={onDone}
      />
    )

  // Eigene Tore höchstens so viele wie das Team geschossen hat
  const ownRaw = ownTeamId === info.home.id ? home : away
  const ownGoals = ownRaw === '' && !official ? null : Number(ownRaw || 0)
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
        <h2 className="t-display mt-2">{official && !info.myReport ? 'Dein Spiel' : 'Resultat posten'}</h2>

        <h3 className="t-title mt-8">Resultat</h3>
        <ul className="mt-1 divide-y divide-line">
          {sides.map(({ team, value, set }) => (
            <li key={team.id} className="flex min-h-16 items-center justify-between gap-4 py-2">
              <span className={['min-w-0 truncate', team.id === ownTeamId ? 't-body-strong' : 't-body'].join(' ')}>{team.name}</span>
              {official ? (
                <span className="t-title tabular">{value}</span>
              ) : (
                <ScoreInput label={`Tore ${team.name}`} value={value} onChange={set} />
              )}
            </li>
          ))}
        </ul>
        {official && info.resultStatus === 'reported' && info.resultBy && !info.resultBy.isMe && (
          <p className="t-meta mt-2 text-ink-2">Von {info.resultBy.name} eingetragen. Stimmt es nicht, melde es beim Spiel.</p>
        )}

        <h3 className="t-title mt-8">Deine Werte</h3>
        <ul className="mt-1 divide-y divide-line">
          {defs.map((def) => (
            <li key={def.key} className="flex min-h-16 items-center justify-between gap-4 py-2">
              <span className="t-body">{def.label}</span>
              <Stepper
                label={def.label}
                value={stats[def.key]}
                step={def.step}
                min={def.min}
                max={def.key === 'goals' && ownGoals !== null ? Math.max(ownGoals, stats.goals ?? 0) : undefined}
                onChange={(value) => setStats((prev) => ({ ...prev, [def.key]: value }))}
              />
            </li>
          ))}
        </ul>

        <h3 className="t-title mt-8">Foto</h3>
        <input
          ref={file}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const chosen = e.target.files?.[0]
            e.target.value = ''
            if (!chosen) return
            try {
              setPhoto(await shrinkPhoto(chosen))
              setProblem('')
            } catch {
              setProblem('Dieses Bild lässt sich nicht lesen. Wähle ein anderes Foto.')
            }
          }}
        />
        {photo && <img src={photo} alt="Dein Foto zum Spiel" className="-mx-4 mt-3 block aspect-[4/3] w-[calc(100%+32px)] max-w-none bg-surface object-cover" />}
        <div className="mt-3 flex gap-2">
          <Button icon={<Camera size={20} aria-hidden />} onClick={() => file.current?.click()}>
            {photo ? 'Anderes Foto' : 'Foto hinzufügen'}
          </Button>
          {photo && (
            <Button icon={<Trash size={20} aria-hidden />} onClick={() => setPhoto(undefined)}>
              Entfernen
            </Button>
          )}
        </div>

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
          Freiwillig. Deine Freunde sehen den Post im Feed.
        </p>
      </div>
      <div className="shrink-0 border-t border-line bg-paper px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        {problem && (
          <p role="alert" className="t-meta mb-3 text-fan-text">
            {problem}
          </p>
        )}
        <Button variant="primary" disabled={saving} onClick={share}>
          {saving ? 'Wird gespeichert …' : info.myReport ? 'Änderungen speichern' : official ? 'Posten' : 'Resultat posten'}
        </Button>
        {info.myReport && (
          <button type="button" disabled={saving} onClick={remove} className="t-meta-strong mt-2 flex h-11 w-full items-center justify-center gap-2 text-ink-2 active:bg-surface">
            <Trash size={20} aria-hidden /> Post löschen
          </button>
        )}
      </div>
    </>
  )
}

/** Resultat posten: Resultat, persönliche Werte, Foto, Notiz; danach die Zusammenfassung */
export function ReportSheet() {
  const { world } = useAppData()
  const { reportMatchId, closeReport, openReport } = useUi()
  const current = reportMatchId ? (world.matchById.get(reportMatchId) ?? null) : null

  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<MatchInfo | null>(current)
  if (current && current.match.id !== last?.match.id) setLast(current)
  const info = current ?? last
  if (!info) return null

  const games = tournamentOf(world, info)
  return (
    <Sheet open={current !== null} onClose={closeReport} label={`Resultat posten: ${info.home.name} gegen ${info.away.name}`} bare>
      {games.length > 1 && (
        <div role="tablist" aria-label="Spiele des Turniers" className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2 pt-4">
          {games.map((g, i) => {
            const on = g.match.id === info.match.id
            const opponent = world.me.teamIds.includes(g.home.id) ? g.away : g.home
            return (
              <button
                key={g.match.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => openReport(g.match.id)}
                className={['t-meta-strong flex h-11 shrink-0 items-center gap-1 rounded-full px-4', on ? 'bg-ink text-paper' : 'bg-surface text-ink'].join(' ')}
              >
                {i + 1}. {opponent.name}
                {g.myReport && <Check size={14} weight="bold" aria-label="gepostet" />}
              </button>
            )
          })}
        </div>
      )}
      <Form key={info.match.id} info={info} onDone={closeReport} />
    </Sheet>
  )
}
