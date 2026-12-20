import { useSyncExternalStore } from 'react'
import { applyPalette, readOverrides, saveOverrides, type Overrides } from './palette'

/**
 * Zustand des Farb-Werkzeugs. Es ist ein Werkzeug zum Entscheiden, kein Teil
 * der App: Es erscheint erst, wenn jemand die Adresse mit `?farben` öffnet.
 * Danach steht es auf diesem Gerät im Profil.
 */
const ENABLED = 'sportwithme:farben-werkzeug'

interface State {
  /** Auf diesem Gerät freigeschaltet */
  enabled: boolean
  open: boolean
  /** Eingeklappt bleibt nur ein kleiner Knopf, damit die App frei ist */
  collapsed: boolean
  overrides: Overrides
}

let state: State = { enabled: false, open: false, collapsed: false, overrides: {} }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

/** Beim Start: gespeicherte Farben anwenden und `?farben` auswerten */
export function initDesign() {
  const overrides = readOverrides()
  applyPalette(overrides)
  const url = new URL(window.location.href)
  const asked = url.searchParams.has('farben')
  if (asked) {
    localStorage.setItem(ENABLED, '1')
    url.searchParams.delete('farben')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
  }
  state = { enabled: asked || localStorage.getItem(ENABLED) === '1', open: asked, collapsed: false, overrides }
}

export const designTool = {
  open: () => set({ open: true, collapsed: false }),
  close: () => set({ open: false }),
  collapse: (collapsed: boolean) => set({ collapsed }),
  /** Werkzeug von diesem Gerät entfernen; die gewählten Farben bleiben */
  hide: () => {
    localStorage.removeItem(ENABLED)
    set({ enabled: false, open: false })
  },
  setOverrides: (overrides: Overrides) => {
    saveOverrides(overrides)
    set({ overrides })
  },
}

export function useDesignTool(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}
