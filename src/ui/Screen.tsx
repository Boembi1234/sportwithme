import type { ReactNode } from 'react'

/** Scrollbarer Screen mit grossem, linksbündigem Titel */
export function Screen({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between px-4 pt-4">
        <h1 className="t-display">{title}</h1>
        {action}
      </div>
      {children}
    </div>
  )
}

/** Tagesüberschrift, die beim Scrollen oben stehen bleibt */
export function DayHeading({ children }: { children: ReactNode }) {
  return <h2 className="t-title sticky top-0 z-10 mt-3 bg-ground px-5 py-2">{children}</h2>
}
