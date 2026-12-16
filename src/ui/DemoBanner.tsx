import { useUi } from '../state/Ui'

/** Ohne Konto auf jedem Screen: Das hier ist die Demo, und so macht man mit */
export function DemoBanner() {
  const { openAccount } = useUi()
  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 bg-ink pl-4 pr-1 pt-[env(safe-area-inset-top)] text-paper">
      <span className="t-meta">Demo mit Beispielfreunden</span>
      <button type="button" onClick={openAccount} className="t-meta-strong h-11 rounded-md px-3 text-paper underline underline-offset-4 active:opacity-70">
        Jetzt mitmachen
      </button>
    </div>
  )
}
