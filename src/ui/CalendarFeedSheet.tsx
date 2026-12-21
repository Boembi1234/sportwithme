import { ArrowsClockwise, Copy, GoogleLogo, AppleLogo } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { dataSource } from '../data'
import { Art } from './Art'
import { Button } from './Button'
import { confirmAction, showToast } from './Feedback'
import { Sheet } from './Sheet'

const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent)

/** Abo-Link: Der Kalender ruft ihn regelmässig ab und zeigt den aktuellen Stand */
function feedUrl(token: string) {
  return `${window.location.origin}/kalender/abo/${token}.ics`
}

/**
 * Live-Kalender: Eigene Spiele und die zum Zuschauen erscheinen im Kalender
 * des Handys und bleiben aktuell. Apple-Kalender abonniert über webcal,
 * Google über seine Abo-Seite; den Link kann man auch kopieren.
 */
export function CalendarFeedSheet({ open, onClose, onFile }: { open: boolean; onClose(): void; onFile?(): void }) {
  const [token, setToken] = useState<string | null>(null)
  const [problem, setProblem] = useState(false)

  useEffect(() => {
    if (!open || token) return
    setProblem(false)
    dataSource.calendarFeedToken?.().then(setToken, () => setProblem(true))
  }, [open, token])

  const url = token ? feedUrl(token) : ''
  const webcal = url.replace(/^https?:/, 'webcal:')
  const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      showToast('Link kopiert. Füg ihn in deinem Kalender als Abo ein.')
    } catch {
      showToast('Kopieren ging nicht. Halte den Link gedrückt und kopier ihn von Hand.')
    }
  }

  async function renew() {
    const ok = await confirmAction({
      title: 'Neuen Link erstellen?',
      text: 'Der alte Link zeigt danach nichts mehr. Abonniere den Kalender auf deinen Geräten mit dem neuen Link nochmals.',
      action: 'Neuer Link',
    })
    if (!ok) return
    try {
      setToken(await dataSource.calendarFeedToken!(true))
      showToast('Neuer Link erstellt. Der alte zeigt nichts mehr.')
    } catch {
      showToast('Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.')
    }
  }

  const apple = (
    <Button key="apple" variant={isApple ? 'primary' : 'secondary'} icon={<AppleLogo size={20} aria-hidden />} disabled={!token} onClick={() => (window.location.href = webcal)}>
      Apple Kalender
    </Button>
  )
  const googleButton = (
    <Button
      key="google"
      variant={isApple ? 'secondary' : 'primary'}
      icon={<GoogleLogo size={20} aria-hidden />}
      disabled={!token}
      onClick={() => window.open(google, '_blank', 'noopener')}
    >
      Google Kalender
    </Button>
  )

  return (
    <Sheet open={open} onClose={onClose} label="Live-Kalender">
      <div className="px-4 pb-8">
        <Art name="leer-kalender" className="mx-auto h-32 w-auto" />
        <h2 className="t-display mt-2">Live-Kalender</h2>
        <p className="t-body mt-2 text-ink-2">
          Deine Spiele und die, bei denen du zuschaust, stehen in deinem Handy-Kalender. Neue Zusagen und verschobene Spiele kommen von selbst nach.
        </p>

        <div className="mt-6 flex flex-col gap-2">{isApple ? [apple, googleButton] : [googleButton, apple]}</div>
        {problem && <p className="t-meta mt-3 text-fan-text">Der Link liess sich nicht laden. Prüfe die Verbindung und öffne das Fenster nochmals.</p>}

        <h3 className="t-body-strong mt-8">Anderer Kalender</h3>
        <p className="t-meta mt-1 text-ink-2">Kopier den Link und füg ihn in deinem Kalender als Abo ein, zum Beispiel in Outlook unter «Kalender hinzufügen».</p>
        <button
          type="button"
          onClick={copy}
          disabled={!token}
          className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-md bg-surface px-3 text-left active:bg-line"
        >
          <span className="t-meta min-w-0 flex-1 truncate text-ink-2">{url || 'Link wird geladen …'}</span>
          <Copy size={20} aria-hidden className="shrink-0" />
          <span className="sr-only">Link kopieren</span>
        </button>

        <p className="t-meta mt-6 text-ink-2">
          Gib den Link nicht weiter: Wer ihn hat, sieht deine Termine. Kalender-Apps fragen meist alle paar Stunden nach, Google auch mal seltener.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="quiet" className="w-auto!" icon={<ArrowsClockwise size={18} aria-hidden />} disabled={!token} onClick={renew}>
            Neuen Link erstellen
          </Button>
          {onFile && (
            <Button variant="quiet" className="w-auto!" onClick={onFile}>
              Einmalig als Datei speichern
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  )
}
