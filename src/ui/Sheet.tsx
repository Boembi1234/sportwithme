import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from '@phosphor-icons/react'

interface SheetProps {
  open: boolean
  onClose(): void
  label: string
  /** Bleibt am unteren Rand stehen, z. B. die Aktionen */
  footer?: ReactNode
  /** Der Inhalt bringt Scrollbereich und Fusszeile selbst mit */
  bare?: boolean
  /** Zusätzlicher Knopf im Kopf, links neben «Schliessen» */
  action?: ReactNode
  /** Knopf oben links, z. B. «Zurück» in mehrstufigen Sheets */
  lead?: ReactNode
  children: ReactNode
}

/**
 * Offene Sheets in der Reihenfolge, in der sie aufgingen. Das zuletzt
 * geöffnete liegt oben, egal wo es im Baum steht: Ein Sheet, das aus einem
 * anderen heraus aufgeht, darf nie dahinter verschwinden.
 */
const stack: symbol[] = []

/** Volles Sheet über dem ganzen Screen, mit abgedunkeltem Hintergrund. */
export function Sheet({ open, onClose, label, footer, bare = false, action, lead, children }: SheetProps) {
  // `mounted` hält das Sheet während der Ausblendung im Baum
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const id = useRef(Symbol('sheet'))
  const [level, setLevel] = useState(0)

  useEffect(() => {
    if (!open) return
    const own = id.current
    stack.push(own)
    setLevel(stack.length - 1)
    return () => {
      stack.splice(stack.indexOf(own), 1)
    }
  }, [open])

  useEffect(() => {
    if (open) {
      setMounted(true)
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(frame)
    }
    setShown(false)
    const timer = window.setTimeout(() => setMounted(false), 280)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Liegen zwei Sheets übereinander, schliesst Escape nur das obere
      if (stack[stack.length - 1] === id.current) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!mounted) return null

  return (
    // Ebenen 40 bis 44, darüber liegen Einstieg (45) und Feier (50)
    <div className="absolute inset-0" style={{ zIndex: 40 + Math.min(level, 4) }}>
      <div
        aria-hidden
        onClick={onClose}
        className={['absolute inset-0 bg-scrim transition-opacity duration-[280ms]', shown ? 'opacity-100' : 'opacity-0'].join(' ')}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        style={{ transform: shown ? 'translateY(0)' : 'translateY(100%)' }}
        className="absolute inset-x-0 bottom-0 top-[max(24px,env(safe-area-inset-top))] flex flex-col rounded-t-lg bg-paper shadow-sheet transition-transform duration-[280ms] ease-sheet"
      >
        <div className="relative flex h-12 shrink-0 items-start justify-center pt-2">
          <span aria-hidden className="h-1 w-9 rounded-full bg-line" />
          {lead && <div className="absolute left-2 top-1">{lead}</div>}
          {action && <div className="absolute right-13 top-1">{action}</div>}
          <button
            ref={closeRef}
            type="button"
            aria-label="Schliessen"
            onClick={onClose}
            className="absolute right-2 top-1 grid size-11 place-items-center rounded-full active:bg-surface"
          >
            <X size={24} aria-hidden />
          </button>
        </div>
        {bare ? children : <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>}
        {footer && (
          <div className="shrink-0 border-t border-line bg-paper px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
