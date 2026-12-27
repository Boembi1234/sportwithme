import { Plus } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { account, dataSource } from '../data'
import { SPORT_LABEL, type Sport } from '../domain/types'
import { SportArt } from './Art'
import { Button } from './Button'
import { showToast } from './Feedback'

export const ALL_SPORTS: Sport[] = ['unihockey', 'fussball', 'handball', 'volleyball', 'eishockey', 'basketball']

/** Grosse Kacheln, eine pro Sportart: der erste Tipp im Einstieg und beim Team hinzufügen */
export function SportTiles({ onPick, meta }: { onPick(sport: Sport): void; meta?(sport: Sport): string }) {
  return (
    <>
      <div role="group" aria-label="Sportart" className="grid grid-cols-2 gap-3">
        {ALL_SPORTS.map((sport) => (
          <button
            key={sport}
            type="button"
            onClick={() => onPick(sport)}
            className="card flex min-h-36 flex-col items-center justify-center gap-2 px-3 py-4 text-center transition-transform active:scale-[0.97]"
          >
            <SportArt sport={sport} size={72} />
            <span className="t-body-strong">{SPORT_LABEL[sport]}</span>
            {meta && <span className="t-caption -mt-1 text-ink-2">{meta(sport)}</span>}
          </button>
        ))}
      </div>
      <MissingSport />
    </>
  )
}

/** Sportart fehlt: kurz melden, landet beim Sportwithme-Team im Feedback */
function MissingSport() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const sport = name.trim()

  async function send() {
    if (!account || !dataSource.sendFeedback) {
      showToast('Melden geht mit einem Konto.')
      return
    }
    setSending(true)
    try {
      await dataSource.sendFeedback(`Sportart fehlt: ${sport}`, 'sportart')
      showToast(`Danke! Wir schauen uns ${sport} an.`)
      setName('')
      setOpen(false)
    } catch {
      showToast('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
    setSending(false)
  }

  if (!open)
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          requestAnimationFrame(() => input.current?.focus())
        }}
        className="t-body-strong mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line-strong text-ink-2 active:bg-surface"
      >
        <Plus size={20} aria-hidden />
        Meine Sportart fehlt
      </button>
    )

  return (
    <form
      className="card mt-3 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (sport.length >= 2 && !sending) void send()
      }}
    >
      <label className="block">
        <span className="t-body-strong">Welche Sportart fehlt dir?</span>
        <input
          ref={input}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          placeholder="z. B. Faustball"
          className="t-body mt-2 block h-12 w-full rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
        />
      </label>
      <p className="t-meta mt-2 text-ink-2">Mannschaften gibt es erst in den Sportarten oben, die meistgewünschten kommen als Nächstes. Trainings und Wettkämpfe postest du schon jetzt in jeder Sportart, mit dem Plus.</p>
      <div className="mt-4 flex gap-2">
        <Button variant="quiet" className="w-auto! shrink-0" onClick={() => setOpen(false)}>
          Abbrechen
        </Button>
        <Button type="submit" variant="primary" disabled={sport.length < 2 || sending}>
          {sending ? 'Wird gemeldet …' : 'Melden'}
        </Button>
      </div>
    </form>
  )
}
