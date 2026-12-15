import type { ReactNode } from 'react'

/** Scrollbarer Screen mit grossem, linksbündigem Titel */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pt-[env(safe-area-inset-top)]">
      <h1 className="t-display px-4 pt-4">{title}</h1>
      {children}
    </div>
  )
}

/** Tagesüberschrift, die beim Scrollen oben stehen bleibt */
export function DayHeading({ children }: { children: ReactNode }) {
  return <h2 className="t-title sticky top-0 z-10 mt-4 bg-paper px-4 py-2">{children}</h2>
}
