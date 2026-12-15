import type { ReactNode } from 'react'

/** Kennzahl: Label klein, Wert fett darunter. Gehört in eine `dl` mit `flex`. */
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0 flex-1">
      <dt className="t-meta truncate text-ink-2">{label}</dt>
      <dd className="t-title tabular">{value}</dd>
    </div>
  )
}
