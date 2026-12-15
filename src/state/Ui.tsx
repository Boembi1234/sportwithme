import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

interface Ui {
  /** Geöffnetes Spiel-Detail */
  matchId: string | null
  openMatch(matchId: string): void
  closeMatch(): void
  /** Demo-Schalter: tut so, als wäre man in der Halle */
  simulateLocation: boolean
  setSimulateLocation(on: boolean): void
}

const Context = createContext<Ui | null>(null)
const SIMULATE_KEY = 'sportwithme:simulate-location'

function readMatchId(): string | null {
  return (window.history.state as { matchId?: string } | null)?.matchId ?? null
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [matchId, setMatchId] = useState<string | null>(readMatchId)
  const [simulateLocation, setSimulate] = useState(() => localStorage.getItem(SIMULATE_KEY) === '1')

  // Das Detail liegt im Browser-Verlauf, damit «Zurück» es schliesst.
  useEffect(() => {
    const onPop = () => setMatchId(readMatchId())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const openMatch = useCallback((id: string) => {
    if (readMatchId()) window.history.replaceState({ matchId: id }, '')
    else window.history.pushState({ matchId: id }, '')
    setMatchId(id)
  }, [])

  const closeMatch = useCallback(() => {
    if (readMatchId()) window.history.back()
    else setMatchId(null)
  }, [])

  const setSimulateLocation = useCallback((on: boolean) => {
    localStorage.setItem(SIMULATE_KEY, on ? '1' : '0')
    setSimulate(on)
  }, [])

  const value = useMemo(
    () => ({ matchId, openMatch, closeMatch, simulateLocation, setSimulateLocation }),
    [matchId, openMatch, closeMatch, simulateLocation, setSimulateLocation],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useUi(): Ui {
  const value = useContext(Context)
  if (!value) throw new Error('useUi ausserhalb von UiProvider verwendet')
  return value
}
