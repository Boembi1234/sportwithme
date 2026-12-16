import type { ReactNode } from 'react'

interface ChipProps {
  active: boolean
  onToggle(): void
  /** Über der Karte schwebt der Chip mit Schatten, sonst hat er einen Rahmen */
  floating?: boolean
  /** Name für Screenreader, wenn der Chip nur ein Icon zeigt */
  label?: string
  children: ReactNode
}

export function Chip({ active, onToggle, floating = false, label, children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onToggle}
      // 44 px Tippfläche um den 36 px hohen Chip
      className="group -my-1 flex h-11 shrink-0 items-center"
    >
      <span
        className={[
          't-meta-strong flex h-9 items-center whitespace-nowrap rounded-full px-4 transition-colors duration-100 ease-out',
          active ? 'bg-ink text-paper' : 'bg-paper text-ink group-active:bg-surface',
          floating ? 'shadow-float' : active ? '' : 'inset-ring inset-ring-line-strong',
        ].join(' ')}
      >
        {children}
      </span>
    </button>
  )
}
