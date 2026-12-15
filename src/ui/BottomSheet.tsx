import { useRef, useState, type PointerEvent, type ReactNode } from 'react'

interface BottomSheetProps {
  label: string
  /** Höhe der Fläche, über der das Sheet liegt */
  containerHeight: number
  /** Sichtbare Höhen in Pixeln, aufsteigend */
  snaps: number[]
  index: number
  onIndexChange(index: number): void
  /** Wird aufgerufen, wenn das Sheet unter die kleinste Höhe gezogen wird */
  onDismiss?(): void
  header: ReactNode
  children: ReactNode
}

/**
 * Sheet über der Karte. Gezogen wird am Kopf; der Inhalt scrollt selbst.
 * Elemente mit `data-no-drag` im Kopf (z. B. Schliessen) lösen kein Ziehen aus.
 */
export function BottomSheet({ label, containerHeight, snaps, index, onIndexChange, onDismiss, header, children }: BottomSheetProps) {
  const max = snaps[snaps.length - 1]
  const min = snaps[0]
  const rest = snaps[Math.min(index, snaps.length - 1)]
  const [dragHeight, setDragHeight] = useState<number | null>(null)
  const drag = useRef<{ startY: number; startHeight: number; moved: boolean } | null>(null)
  const height = dragHeight ?? rest
  const expandable = snaps.length > 1

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('[data-no-drag]')) return
    drag.current = { startY: e.clientY, startHeight: rest, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    const delta = d.startY - e.clientY
    if (!d.moved && Math.abs(delta) < 6) return
    d.moved = true
    const floor = onDismiss ? 0 : min
    setDragHeight(Math.max(floor, Math.min(max, d.startHeight + delta)))
  }

  function onPointerUp() {
    const d = drag.current
    if (!d) return
    if (d.moved && dragHeight !== null) {
      if (onDismiss && dragHeight < min * 0.6) {
        onDismiss()
      } else {
        let nearest = 0
        snaps.forEach((snap, i) => {
          if (Math.abs(snap - dragHeight) < Math.abs(snaps[nearest] - dragHeight)) nearest = i
        })
        onIndexChange(nearest)
      }
    }
    setDragHeight(null)
    // `moved` bleibt bis zum folgenden Klick stehen, damit Ziehen nicht umschaltet
    window.setTimeout(() => (drag.current = null), 0)
  }

  function onClick(e: React.MouseEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('[data-no-drag]')) return
    if (drag.current?.moved || !expandable) return
    onIndexChange(index === 0 ? snaps.length - 1 : 0)
  }

  return (
    <section
      aria-label={label}
      // Das Element ist immer so hoch wie die Fläche; sichtbar ist, was die
      // Verschiebung freigibt. So bleibt der Übergang ruhig, auch wenn sich
      // die Rasthöhen mit dem Inhalt ändern.
      style={{
        height: containerHeight,
        transform: `translateY(${containerHeight - height}px)`,
        transition: dragHeight === null ? 'transform 280ms var(--ease-sheet)' : 'none',
      }}
      className="absolute inset-x-0 bottom-0 z-20 rounded-t-lg bg-paper shadow-sheet will-change-transform"
    >
      <div style={{ height: max }} className="flex flex-col">
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onClick}
        className="shrink-0 touch-none select-none"
      >
        {expandable ? (
          <button
            type="button"
            aria-expanded={index > 0}
            aria-label={index > 0 ? 'Liste verkleinern' : 'Liste öffnen'}
            className="flex h-5 w-full items-center justify-center"
          >
            <span className="h-1 w-9 rounded-full bg-line" />
          </button>
        ) : (
          <div aria-hidden className="flex h-5 items-center justify-center">
            <span className="h-1 w-9 rounded-full bg-line" />
          </div>
        )}
        {header}
      </div>
      <div
        inert={expandable && index === 0 && dragHeight === null}
        className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {children}
      </div>
      </div>
    </section>
  )
}
