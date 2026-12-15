import type { InputHTMLAttributes, ReactNode } from 'react'

export const FIELD = 't-body h-13 w-full rounded-md bg-surface px-4 text-ink outline-none placeholder:text-ink-3 focus:inset-ring-2 focus:inset-ring-ink'

/** Beschriftetes Eingabefeld */
export function Field({ label, children, ...props }: { label: string; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="mt-4 block">
      <span className="t-meta text-ink-2">{label}</span>
      {children ?? <input className={`${FIELD} mt-1 block`} {...props} />}
    </label>
  )
}
