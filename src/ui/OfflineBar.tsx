import { useConnection } from '../state/AppData'
import { formatTime } from '../domain/dates'

/** Oben, wenn die Daten nicht frisch sind: Stand der Daten und wartende Berichte */
export function OfflineBar() {
  const { offline, staleAt, queued, retry } = useConnection()
  if (!offline && queued === 0) return null
  const parts = [
    offline ? (staleAt ? `Offline, Stand ${formatTime(staleAt)}` : 'Offline') : 'Wieder online',
    queued > 0 ? `${queued} ${queued === 1 ? 'Resultat wird' : 'Resultate werden'} gesendet` : '',
  ].filter(Boolean)
  return (
    <div role="status" className="on-dark flex h-11 shrink-0 items-center justify-between gap-2 bg-loss pl-4 pr-1 text-paper">
      <span className="t-meta truncate">{parts.join('. ')}</span>
      <button type="button" onClick={retry} className="t-meta-strong h-11 shrink-0 rounded-md px-3 underline underline-offset-4 active:opacity-70">
        Neu laden
      </button>
    </div>
  )
}
