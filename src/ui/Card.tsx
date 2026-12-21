import type { ReactNode } from 'react'

/** Weisse Karte auf dem Seitengrund; der Inhalt bringt sein Innenmass selbst mit */
export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`card mx-4 overflow-hidden ${className}`}>{children}</div>
}

/** Abschnitt mit Titel über einer Karte */
export function CardSection({ title, meta, className = '', children }: { title: string; meta?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <div className="flex items-baseline justify-between gap-3 px-5">
        <h3 className="t-title">{title}</h3>
        {meta && <p className="t-meta tabular text-ink-2">{meta}</p>}
      </div>
      <Card className={`mt-2 ${className}`}>{children}</Card>
    </section>
  )
}

/** Symbol in einer getönten Kachel, z. B. vor einer Zeile */
export function IconTile({ children, tone = 'play' }: { children: ReactNode; tone?: 'play' | 'fan' | 'plain' }) {
  const style = tone === 'fan' ? 'bg-fan/15 text-fan-text' : tone === 'plain' ? 'bg-surface text-ink-2' : 'bg-accent-tint text-ink'
  return (
    <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-md ${style}`}>
      {children}
    </span>
  )
}
