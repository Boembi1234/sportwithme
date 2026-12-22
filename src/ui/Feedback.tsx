import { useEffect, useRef, useState } from 'react'
import { Button } from './Button'

interface ConfirmRequest {
  title: string
  text?: string
  /** Text des Hauptknopfs, z. B. «Löschen» */
  action: string
  resolve(ok: boolean): void
}

interface Toast {
  id: number
  text: string
  undo?: () => void
}

let showConfirm: ((r: ConfirmRequest) => void) | null = null
let pushToast: ((t: Toast) => void) | null = null
let nextId = 1
/** Meldung von vor dem ersten Bild, z. B. aus einem Einladungslink */
let waiting: Toast | null = null

/** Rückfrage für Endgültiges, als eigenes Sheet statt Browser-Dialog */
export function confirmAction(options: { title: string; text?: string; action: string }): Promise<boolean> {
  return new Promise((resolve) => {
    if (!showConfirm) return resolve(window.confirm(options.title))
    showConfirm({ ...options, resolve })
  })
}

/** Kurze Leiste über der Tab-Leiste; mit `undo` ein Knopf «Rückgängig» */
export function showToast(text: string, undo?: () => void) {
  const toast = { id: nextId++, text, undo }
  if (pushToast) pushToast(toast)
  else waiting = toast
}

export function FeedbackHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    showConfirm = setRequest
    pushToast = setToast
    if (waiting) setToast(waiting)
    waiting = null
    return () => {
      showConfirm = null
      pushToast = null
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast((t) => (t?.id === toast.id ? null : t)), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!request) return
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request])

  function answer(ok: boolean) {
    request?.resolve(ok)
    setRequest(null)
  }

  return (
    <>
      {request && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40" onClick={() => answer(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby={request.text ? 'confirm-text' : undefined}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] rounded-t-lg bg-paper px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-6"
          >
            <h2 id="confirm-title" className="t-title">
              {request.title}
            </h2>
            {request.text && (
              <p id="confirm-text" className="t-body mt-2 text-ink-2">
                {request.text}
              </p>
            )}
            <div className="mt-6 flex gap-2">
              <Button ref={cancelRef} className="flex-1" onClick={() => answer(false)}>
                Abbrechen
              </Button>
              <Button variant="primary" className="flex-1" onClick={() => answer(true)}>
                {request.action}
              </Button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div
          role="status"
          className="t-body pointer-events-auto fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[65] mx-auto flex w-[calc(100%-32px)] max-w-[398px] items-center gap-3 rounded-md bg-ink py-1 pl-4 pr-1 text-paper on-dark"
        >
          <span className="min-w-0 flex-1 py-2">{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.()
                setToast(null)
              }}
              className="t-body-strong h-11 shrink-0 rounded-md px-3 active:bg-paper/10"
            >
              Rückgängig
            </button>
          )}
        </div>
      )}
    </>
  )
}
