import { Minus, Plus } from '@phosphor-icons/react'

interface StepperProps {
  label: string
  value: number
  onChange(value: number): void
  step?: number
  max?: number
  /** Untergrenze; Plus-Minus-Bilanz im Eishockey darf negativ sein */
  min?: number
}

/** Zähler mit Minus und Plus, für Resultat und persönliche Werte */
export function Stepper({ label, value, onChange, step = 1, max = 99, min = 0 }: StepperProps) {
  const button = 'grid size-11 place-items-center rounded-full bg-surface active:bg-line disabled:text-ink-3 disabled:active:bg-surface'
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center">
      <button type="button" aria-label={`${label} verringern`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} className={button}>
        <Minus size={20} weight="bold" aria-hidden />
      </button>
      <output aria-live="polite" className="t-title tabular w-12 text-center">
        {value > 0 && min < 0 ? `+${value}` : value}
      </output>
      <button type="button" aria-label={`${label} erhöhen`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} className={button}>
        <Plus size={20} weight="bold" aria-hidden />
      </button>
    </div>
  )
}
