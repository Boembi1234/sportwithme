import { useState } from 'react'
import { dataSource } from '../data'
import { Button } from '../ui/Button'
import { showToast } from '../ui/Feedback'
import { Sheet } from '../ui/Sheet'

const MAX = 1000

/** Rückmeldung in der Testphase: landet in Supabase, nur für die Auswertung */
export function FeedbackSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState('')

  async function send() {
    setSending(true)
    setProblem('')
    try {
      await dataSource.sendFeedback!(body, window.location.hash.replace('#/', '') || 'home')
      setBody('')
      onClose()
      showToast('Danke! Ist angekommen.')
    } catch {
      setProblem('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
    setSending(false)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Feedback geben"
      footer={
        <Button variant="primary" disabled={!body.trim() || sending} onClick={send}>
          {sending ? 'Wird gesendet …' : 'Senden'}
        </Button>
      }
    >
      <div className="px-4 pb-8">
        <h2 className="t-display">Feedback geben</h2>
        <p className="t-body mt-2 text-ink-2">
          Was fehlt, was nervt, was gefällt dir? Jeder Satz hilft. Nur das Sportwithme-Team liest mit.
        </p>
        <label className="mt-6 block">
          <span className="flex items-baseline justify-between">
            <span className="t-meta-strong">Deine Rückmeldung</span>
            <span className="t-meta tabular text-ink-2">
              {body.length} von {MAX}
            </span>
          </span>
          <textarea
            value={body}
            maxLength={MAX}
            onChange={(e) => setBody(e.target.value)}
            placeholder="z. B. Beim Resultat posten hätte ich gern …"
            className="t-body mt-2 block h-40 w-full resize-none rounded-md bg-surface p-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
          />
        </label>
        {problem && (
          <p role="alert" className="t-meta mt-2 text-accent-pressed">
            {problem}
          </p>
        )}
      </div>
    </Sheet>
  )
}
