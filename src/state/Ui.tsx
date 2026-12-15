import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

interface Ui {
  /** Geöffnetes Spiel-Detail */
  matchId: string | null
  openMatch(matchId: string): void
  closeMatch(): void
  /** Spiel, zu dem gerade ein Spielbericht geschrieben wird */
  reportMatchId: string | null
  openReport(matchId: string): void
  closeReport(): void
  /** Demo-Schalter: tut so, als wäre man in der Halle */
  simulateLocation: boolean
  setSimulateLocation(on: boolean): void
}

const Context = createContext<Ui | null>(null)
const SIMULATE_KEY = 'sportwithme:simulate-location'

interface HistoryState {
  matchId?: string
  reportMatchId?: string
}

function readMatchId(): string | null {
  return (window.history.state as HistoryState | null)?.matchId ?? null
}

function readReportId(): string | null {
  return (window.history.state as HistoryState | null)?.reportMatchId ?? null
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [matchId, setMatchId] = useState<string | null>(readMatchId)
  const [reportMatchId, setReportMatchId] = useState<string | null>(readReportId)
  const [simulateLocation, setSimulate] = useState(() => localStorage.getItem(SIMULATE_KEY) === '1')

  // Das Detail liegt im Browser-Verlauf, damit «Zurück» es schliesst.
  useEffect(() => {
    const onPop = () => {
      setMatchId(readMatchId())
      setReportMatchId(readReportId())
    }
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

  // Der Bericht liegt als eigener Eintrag über dem Detail, falls eines offen ist
  const openReport = useCallback((id: string) => {
    window.history.pushState({ matchId: readMatchId() ?? undefined, reportMatchId: id }, '')
    setReportMatchId(id)
  }, [])

  const closeReport = useCallback(() => {
    if (readReportId()) window.history.back()
    else setReportMatchId(null)
  }, [])

  const setSimulateLocation = useCallback((on: boolean) => {
    localStorage.setItem(SIMULATE_KEY, on ? '1' : '0')
    setSimulate(on)
  }, [])

  const value = useMemo(
    () => ({
      matchId,
      openMatch,
      closeMatch,
      reportMatchId,
      openReport,
      closeReport,
      simulateLocation,
      setSimulateLocation,
    }),
    [matchId, openMatch, closeMatch, reportMatchId, openReport, closeReport, simulateLocation, setSimulateLocation],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useUi(): Ui {
  const value = useContext(Context)
  if (!value) throw new Error('useUi ausserhalb von UiProvider verwendet')
  return value
}
