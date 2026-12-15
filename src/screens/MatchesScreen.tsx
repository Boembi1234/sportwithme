import { useMemo, useState } from 'react'
import { now } from '../domain/clock'
import { addDays, dayKey, formatDayHeading, startOfDay } from '../domain/dates'
import { SPORT_LABEL, type Sport } from '../domain/types'
import type { MatchInfo } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import { Chip } from '../ui/Chip'
import { MatchRow } from '../ui/MatchRow'
import { DayHeading, Screen } from '../ui/Screen'
import { SportIcon } from '../ui/SportIcon'

const SPORTS: Sport[] = ['unihockey', 'fussball', 'handball', 'volleyball']
const DAYS_AHEAD = 14

export function MatchesScreen() {
  const { world } = useAppData()
  const { openMatch } = useUi()
  const [sport, setSport] = useState<Sport | null>(null)
  const today = useMemo(() => startOfDay(now()), [])

  const upcoming = useMemo(() => {
    const keys = new Set(Array.from({ length: DAYS_AHEAD }, (_, i) => dayKey(addDays(today, i))))
    return world.matches.filter((i) => keys.has(i.day))
  }, [world, today])

  // Eigene Spiele gehören dazu: Wer spielt, hat den Termin ohnehin
  const planned = upcoming.filter((i) => i.iGo || i.iCheckedIn || i.ownMatch)
  const days = useMemo(() => {
    const groups = new Map<string, MatchInfo[]>()
    for (const info of upcoming) {
      if (sport && info.sport !== sport) continue
      const list = groups.get(info.day) ?? []
      list.push(info)
      groups.set(info.day, list)
    }
    return [...groups.values()]
  }, [upcoming, sport])

  return (
    <Screen title="Spiele">
      <h2 className="t-title mt-6 px-4">Vorgemerkt</h2>
      {planned.length === 0 ? (
        <p className="t-meta mt-3 px-4 text-ink-2">
          Noch nichts vorgemerkt. Öffne ein Spiel und tippe auf «Ich gehe hin».
        </p>
      ) : (
        <div className="mt-1">
          {planned.map((info) => (
            <MatchRow key={info.match.id} info={info} showDate onSelect={() => openMatch(info.match.id)} />
          ))}
        </div>
      )}

      <h2 className="t-title mt-8 px-4">Nächste 14 Tage</h2>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto px-4 py-1">
        <Chip active={sport === null} onToggle={() => setSport(null)}>
          Alle
        </Chip>
        {SPORTS.map((s) => (
          <Chip key={s} active={sport === s} onToggle={() => setSport(sport === s ? null : s)}>
            <SportIcon sport={s} size={20} aria-hidden className="-ml-1 mr-2" />
            {SPORT_LABEL[s]}
          </Chip>
        ))}
      </div>

      {days.length === 0 && (
        <p className="t-meta mt-6 px-4 text-ink-2">In den nächsten 14 Tagen ist in dieser Sportart nichts angesetzt.</p>
      )}
      {days.map((list) => (
        <section key={list[0].day}>
          <DayHeading>{formatDayHeading(list[0].start, today)}</DayHeading>
          {list.map((info) => (
            <MatchRow key={info.match.id} info={info} onSelect={() => openMatch(info.match.id)} />
          ))}
        </section>
      ))}
      <div className="h-8" />
    </Screen>
  )
}
