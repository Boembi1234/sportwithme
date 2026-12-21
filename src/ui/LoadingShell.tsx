/** App-Hülle beim Start: Platzhalter in der Form der Inhalte, kein weisser Screen */
export function LoadingShell({ failed, onRetry }: { failed: boolean; onRetry(): void }) {
  return (
    <div className="mx-auto flex h-dvh max-w-[430px] flex-col bg-paper">
      <div className="px-4 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="skeleton h-9 w-32 rounded-sm" />
      </div>
      {failed ? (
        <div role="alert" className="px-4 pt-8">
          <p className="t-body-strong">Keine Verbindung</p>
          <p className="t-meta mt-1 text-ink-2">
            Die App konnte keine Daten laden. Prüfe das Netz und versuch es nochmals.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="t-body-strong mt-4 h-13 w-full rounded-full bg-ink text-paper active:opacity-80"
          >
            Nochmals versuchen
          </button>
        </div>
      ) : (
        <div aria-busy="true" aria-label="Lädt" className="mt-6 flex-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="border-b border-line px-4 py-4">
              <div className="flex items-center gap-3">
                <div className="skeleton size-9 rounded-full" />
                <div className="flex-1">
                  <div className="skeleton h-4 w-32 rounded-sm" />
                  <div className="skeleton mt-2 h-3 w-20 rounded-sm" />
                </div>
              </div>
              <div className="skeleton mt-4 h-24 rounded-md" />
            </div>
          ))}
        </div>
      )}
      <div className="h-16 border-t border-line" />
    </div>
  )
}
