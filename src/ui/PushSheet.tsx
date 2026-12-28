import { Export, PlusSquare } from '@phosphor-icons/react'
import { useEffect, useState, type ReactNode } from 'react'
import type { PushTopic } from '../domain/pushText'
import { disablePush, enablePush, pushOff, pushState, setPushOff, type PushState } from '../push'
import { Murmel } from './Art'
import { Button } from './Button'
import { showToast } from './Feedback'
import { Sheet } from './Sheet'
import { Switch } from './Switch'

const FAILED = 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.'

const TOPICS: { id: PushTopic; title: string; hint: string }[] = [
  { id: 'start', title: 'Freunde treten an', hint: 'Am selben Tag. Beginnt es früh, am Abend davor.' },
  { id: 'cheer', title: 'Anfeuern und Kommentare', hint: 'Wenn dich jemand anfeuert oder dir schreibt.' },
  { id: 'ask', title: 'Wie lief es?', hint: 'Nach deinem Einsatz, damit du das Resultat nicht vergisst.' },
  { id: 'result', title: 'Resultate von Freunden', hint: 'Höchstens einmal pro Stunde, zusammengefasst.' },
  { id: 'request', title: 'Anfragen und Einladungen', hint: 'Freundschaft, ein Spiel oder ein Team.' },
]

/** Stand auf diesem Gerät; beim Zurückkommen neu lesen, er ändert sich auch in den Einstellungen des Handys */
export function usePushState(): [PushState, (state: PushState) => void] {
  const [state, setState] = useState(pushState)
  useEffect(() => {
    const read = () => setState(pushState())
    document.addEventListener('visibilitychange', read)
    return () => document.removeEventListener('visibilitychange', read)
  }, [])
  return [state, setState]
}

const Step = ({ n, children }: { n: number; children: ReactNode }) => (
  <li className="flex items-start gap-3 py-2">
    <span aria-hidden className="t-meta-strong tabular grid size-7 shrink-0 place-items-center rounded-full bg-ink text-paper">
      {n}
    </span>
    <span className="t-body min-w-0 flex-1 pt-0.5">{children}</span>
  </li>
)

function Choices() {
  const [off, setOff] = useState<PushTopic[] | null>(null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    pushOff().then(setOff, () => setProblem('Deine Auswahl liess sich nicht laden. Prüfe die Verbindung.'))
  }, [])

  async function toggle(id: PushTopic, on: boolean) {
    const before = off!
    const next = on ? before.filter((t) => t !== id) : [...before, id]
    setOff(next)
    setProblem('')
    try {
      await setPushOff(next)
    } catch {
      setOff(before)
      setProblem(FAILED)
    }
  }

  return (
    <>
      {off && (
        <ul className="mt-4 border-t border-line">
          {TOPICS.map(({ id, title, hint }) => (
            <li key={id} className="flex items-center gap-3 border-b border-line py-3">
              <div className="min-w-0 flex-1">
                <p className="t-body-strong">{title}</p>
                <p className="t-meta text-ink-2">{hint}</p>
              </div>
              <Switch label={title} checked={!off.includes(id)} onChange={(on) => void toggle(id, on)} />
            </li>
          ))}
        </ul>
      )}
      {problem && (
        <p role="alert" className="t-meta mt-3 text-fan-text">
          {problem}
        </p>
      )}
    </>
  )
}

interface PushSheetProps {
  open: boolean
  state: PushState
  onState(state: PushState): void
  onClose(): void
}

/** Mitteilungen einschalten, auswählen und wieder ausschalten */
export function PushSheet({ open, state, onState, onClose }: PushSheetProps) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function run(task: () => Promise<PushState>) {
    setBusy(true)
    setProblem('')
    try {
      onState(await task())
    } catch {
      setProblem(FAILED)
      onState(pushState())
    }
    setBusy(false)
  }

  return (
    <Sheet open={open} onClose={onClose} label="Mitteilungen">
      <div className="px-4 pb-8">
        {state !== 'on' && <Murmel name="pfeift" className="mx-auto h-44 w-auto" />}
        <h2 className={['t-display', state === 'on' ? '' : 'mt-4'].join(' ')}>{state === 'on' ? 'Mitteilungen' : 'Verpass keinen Einsatz'}</h2>
        <p className="t-body mt-1 text-ink-2">
          {state === 'on'
            ? 'Von 22 bis 8 Uhr ist Ruhe. Die Auswahl gilt für alle deine Geräte.'
            : 'Du erfährst, wann deine Freunde antreten und wer dich anfeuert. Von 22 bis 8 Uhr ist Ruhe.'}
        </p>

        {state === 'on' && (
          <>
            <Choices />
            <Button
              className="mt-6"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await disablePush()
                  showToast('Auf diesem Gerät kommen keine Mitteilungen mehr.')
                  return pushState()
                })
              }
            >
              Auf diesem Gerät ausschalten
            </Button>
          </>
        )}

        {state === 'off' && (
          <Button variant="primary" className="mt-6" disabled={busy} onClick={() => void run(enablePush)}>
            {busy ? 'Einen Moment …' : 'Einschalten'}
          </Button>
        )}

        {state === 'install' && (
          <>
            <p className="t-body-strong mt-6">Auf dem iPhone geht das nur, wenn Sportwithme auf dem Home-Bildschirm liegt:</p>
            <ol className="mt-2">
              <Step n={1}>
                Tippe unten auf <Export size={20} aria-hidden className="inline align-text-bottom" /> Teilen. Siehst du es nicht, öffne die Seite in Safari.
              </Step>
              <Step n={2}>
                Wähle <PlusSquare size={20} aria-hidden className="inline align-text-bottom" /> Zum Home-Bildschirm.
              </Step>
              <Step n={3}>Öffne Sportwithme von dort, melde dich an und komm unter Profil, Einstellungen, Mitteilungen hierher zurück.</Step>
            </ol>
          </>
        )}

        {state === 'blocked' && (
          <p className="t-body mt-6 rounded-md bg-surface p-4">
            Dein Handy sperrt Mitteilungen von Sportwithme. Erlaube sie in den Einstellungen deines Handys oder Browsers und komm dann hierher zurück.
          </p>
        )}

        {state === 'unsupported' && <p className="t-body mt-6 rounded-md bg-surface p-4">Dieser Browser kann keine Mitteilungen empfangen. Auf dem Handy klappt es mit Safari oder Chrome.</p>}

        {problem && (
          <p role="alert" className="t-meta mt-3 text-fan-text">
            {problem}
          </p>
        )}
      </div>
    </Sheet>
  )
}

/** «Später» gilt drei Wochen, beim zweiten Mal für immer. Einschalten geht weiterhin unter Einstellungen */
const LATER_KEY = 'sportwithme:push-later'
const LATER_MS = 21 * 86_400_000

export function pushHintDue(at: number, state: PushState, stored = localStorage.getItem(LATER_KEY)): boolean {
  if (state !== 'off' && state !== 'install') return false
  const [count, last] = (stored ?? '0,0').split(',').map(Number)
  return count === 0 || (count === 1 && at - last > LATER_MS)
}

export function pushHintLater(at: number) {
  const count = Number((localStorage.getItem(LATER_KEY) ?? '0').split(',')[0])
  localStorage.setItem(LATER_KEY, `${count + 1},${at}`)
}
