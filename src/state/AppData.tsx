import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { dataSource } from '../data'
import { now } from '../domain/clock'
import { buildWorld, type RawData, type World } from '../domain/world'

interface AppData {
  world: World
  setGoing(matchId: string, going: boolean): Promise<void>
  checkIn(matchId: string): Promise<void>
  /** Zusagen und Check-ins auf den Ausgangsstand setzen */
  reset(): Promise<void>
}

const Context = createContext<AppData | null>(null)

async function loadAll(): Promise<RawData> {
  const [venues, leagues, teams, users, matches, attendances, checkIns] = await Promise.all([
    dataSource.getVenues(),
    dataSource.getLeagues(),
    dataSource.getTeams(),
    dataSource.getUsers(),
    dataSource.getMatches(),
    dataSource.getAttendances(),
    dataSource.getCheckIns(),
  ])
  return { venues, leagues, teams, users, matches, attendances, checkIns }
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [raw, setRaw] = useState<RawData | null>(null)

  useEffect(() => {
    let cancelled = false
    loadAll().then((data) => {
      if (!cancelled) setRaw(data)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const setGoing = useCallback(async (matchId: string, going: boolean) => {
    const attendances = await dataSource.setAttendance(matchId, going)
    setRaw((prev) => (prev ? { ...prev, attendances } : prev))
  }, [])

  const checkIn = useCallback(async (matchId: string) => {
    const checkIns = await dataSource.checkIn(matchId, now())
    setRaw((prev) => (prev ? { ...prev, checkIns } : prev))
  }, [])

  const reset = useCallback(async () => {
    await dataSource.reset()
    setRaw(await loadAll())
  }, [])

  const value = useMemo(
    () => (raw ? { world: buildWorld(raw), setGoing, checkIn, reset } : null),
    [raw, setGoing, checkIn, reset],
  )

  // Die lokalen Daten sind sofort da; ein Ladezustand wird erst mit einem
  // echten Backend nötig.
  if (!value) return null
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAppData(): AppData {
  const value = useContext(Context)
  if (!value) throw new Error('useAppData ausserhalb von AppDataProvider verwendet')
  return value
}
