import { useMemo, useRef, useState } from 'react'
import { CornersOut, X } from '@phosphor-icons/react'
import { now } from '../domain/clock'
import { CANTON_NAME } from '../domain/cantons'
import { addDays, dayKey, formatDayHeading, startOfDay } from '../domain/dates'
import { POINTS } from '../domain/scoring'
import type { MatchInfo } from '../domain/world'
import { MapView, type MapViewHandle } from '../map/MapView'
import type { PinData } from '../map/Pin'
import { useAppData } from '../state/AppData'
import { useUi } from '../state/Ui'
import type { Person } from '../ui/Avatar'
import { BonusTag } from '../ui/BonusTag'
import { BottomSheet } from '../ui/BottomSheet'
import { Chip } from '../ui/Chip'
import { DateStrip } from '../ui/DateStrip'
import { MatchRow, matchPeople } from '../ui/MatchRow'
import { useElementHeight } from '../ui/useElementHeight'

type Filter = 'friendsPlay' | 'friendsGo' | 'new'

const FILTERS: { id: Filter; label: string; test(info: MatchInfo): boolean }[] = [
  { id: 'friendsPlay', label: 'Freunde spielen', test: (i) => i.friendsPlaying.length > 0 },
  { id: 'friendsGo', label: 'Freunde gehen hin', test: (i) => i.friendsGoing.length > 0 },
  { id: 'new', label: 'Neu für mich', test: (i) => i.isNew },
]

const DAYS_AHEAD = 14
const PEEK = 76
const CHIPS_INSET = 64

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

function toPins(infos: MatchInfo[]): PinData[] {
  const byVenue = new Map<string, MatchInfo[]>()
  for (const info of infos) {
    const list = byVenue.get(info.venue.id) ?? []
    list.push(info)
    byVenue.set(info.venue.id, list)
  }
  return [...byVenue.values()].map((list) => {
    const people = new Map<string, Person>()
    for (const info of list) {
      for (const person of matchPeople(info)) {
        if (!people.has(person.user.id) || person.playing) people.set(person.user.id, person)
      }
    }
    const { venue } = list[0]
    return {
      venueId: venue.id,
      name: venue.name,
      lat: venue.lat,
      lng: venue.lng,
      count: list.length,
      sport: list[0].sport,
      people: [...people.values()].sort((a, b) => Number(b.playing) - Number(a.playing)),
    }
  })
}

export function MapScreen() {
  const { world } = useAppData()
  const { openMatch } = useUi()
  const today = useMemo(() => startOfDay(now()), [])
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)), [today])

  const [selectedDay, setSelectedDay] = useState(() => dayKey(today))
  const [filters, setFilters] = useState<Set<Filter>>(new Set())
  const [venueId, setVenueId] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(false)

  const mapRef = useRef<MapViewHandle>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const venueHeaderRef = useRef<HTMLDivElement>(null)
  const venueListRef = useRef<HTMLDivElement>(null)
  const areaHeight = useElementHeight(areaRef)
  const venueHeaderHeight = useElementHeight(venueHeaderRef)
  const venueListHeight = useElementHeight(venueListRef)

  const upcoming = useMemo(() => {
    const keys = new Set(days.map(dayKey))
    return world.matches.filter((i) => keys.has(i.day))
  }, [world, days])

  const marked = useMemo(
    () => new Set(upcoming.filter((i) => i.friendsPlaying.length + i.friendsGoing.length > 0).map((i) => i.day)),
    [upcoming],
  )

  const dayMatches = useMemo(() => upcoming.filter((i) => i.day === selectedDay), [upcoming, selectedDay])
  const visible = useMemo(() => {
    if (filters.size === 0) return dayMatches
    const active = FILTERS.filter((f) => filters.has(f.id))
    return dayMatches.filter((i) => active.some((f) => f.test(i)))
  }, [dayMatches, filters])
  const pins = useMemo(() => toPins(visible), [visible])

  const venueMatches = venueId ? visible.filter((i) => i.venue.id === venueId) : []
  const venue = venueMatches[0]?.venue ?? null

  function selectDay(day: string) {
    setSelectedDay(day)
    setVenueId(null)
  }

  function toggleFilter(id: Filter) {
    setFilters((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setVenueId(null)
  }

  function selectVenue(id: string | null) {
    setVenueId(id)
    if (id) setListOpen(false)
  }

  const listHeight = Math.round(areaHeight * 0.78)
  const venueHeight = Math.min(Math.round(areaHeight * 0.72), 20 + venueHeaderHeight + venueListHeight)
  const sheetHeight = venue ? venueHeight : listOpen ? listHeight : PEEK

  const withFriends = visible.filter((i) => i.friendsPlaying.length + i.friendsGoing.length > 0).length
  const title =
    filters.size > 0 && dayMatches.length > 0
      ? `${visible.length} von ${plural(dayMatches.length, 'Spiel', 'Spielen')}`
      : visible.length === 0
        ? 'Keine Spiele'
        : plural(visible.length, 'Spiel', 'Spiele')
  const summary =
    dayMatches.length === 0
      ? 'An diesem Tag ist nichts angesetzt.'
      : visible.length === 0
        ? 'Kein Spiel passt zu den Filtern.'
        : [
            `in ${plural(pins.length, 'Halle', 'Hallen')}`,
            ...(withFriends > 0 ? [`${withFriends} mit Freunden`] : []),
          ].join(', ')

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 border-b border-line bg-paper pt-[env(safe-area-inset-top)]">
        <h1 className="t-title px-4 pb-1 pt-3">{formatDayHeading(days.find((d) => dayKey(d) === selectedDay)!, today)}</h1>
        <div className="pb-2">
          <DateStrip days={days} selected={selectedDay} marked={marked} onSelect={selectDay} />
        </div>
      </header>

      <div
        ref={areaRef}
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{ '--map-inset-bottom': `${PEEK}px` } as React.CSSProperties}
      >
        <MapView
          ref={mapRef}
          pins={pins}
          selectedVenueId={venue?.id ?? null}
          onSelect={selectVenue}
          padding={{ top: CHIPS_INSET, bottom: sheetHeight }}
        />

        <div className="no-scrollbar absolute inset-x-0 top-3 z-10 flex gap-2 overflow-x-auto px-4 py-1">
          {FILTERS.map((f) => (
            <Chip key={f.id} floating active={filters.has(f.id)} onToggle={() => toggleFilter(f.id)}>
              {f.label}
            </Chip>
          ))}
        </div>

        {!venue && pins.length > 0 && (
          <button
            type="button"
            aria-label="Alle Spiele des Tages zeigen"
            onClick={() => mapRef.current?.fitPins()}
            style={{ bottom: PEEK + 12 }}
            className="absolute right-4 z-10 grid size-11 place-items-center rounded-full bg-paper shadow-float active:bg-surface"
          >
            <CornersOut size={24} aria-hidden />
          </button>
        )}

        {areaHeight > 0 && (
          <BottomSheet
            label={venue ? venue.name : 'Spiele des Tages'}
            containerHeight={areaHeight}
            snaps={venue ? [venueHeight] : [PEEK, listHeight]}
            index={venue ? 0 : listOpen ? 1 : 0}
            onIndexChange={(i) => !venue && setListOpen(i === 1)}
            onDismiss={venue ? () => setVenueId(null) : undefined}
            header={
              venue ? (
                <div ref={venueHeaderRef} className="flex items-start gap-3 px-4 pb-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="t-title truncate">{venue.name}</h2>
                    <p className="t-meta text-ink-2">
                      {venue.city}, Kanton {CANTON_NAME[venue.canton]}
                    </p>
                    {(venueMatches[0].fresh.venue || venueMatches[0].fresh.canton) && (
                      <p className="mt-2 flex flex-wrap gap-2">
                        {venueMatches[0].fresh.venue && (
                          <BonusTag label={venue.kind === 'stadion' ? 'Neues Stadion' : 'Neue Halle'} points={POINTS.newVenue} />
                        )}
                        {venueMatches[0].fresh.canton && <BonusTag label="Neuer Kanton" points={POINTS.newCanton} />}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    data-no-drag
                    aria-label="Schliessen"
                    onClick={() => setVenueId(null)}
                    className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full active:bg-surface"
                  >
                    <X size={24} aria-hidden />
                  </button>
                </div>
              ) : (
                <div className="flex items-start gap-3 px-4 pb-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="t-title">{title}</h2>
                    <p className="t-meta text-ink-2">{summary}</p>
                  </div>
                  {dayMatches.length > 0 && visible.length === 0 && (
                    <button
                      type="button"
                      data-no-drag
                      onClick={() => setFilters(new Set())}
                      className="t-body-strong -mr-2 -mt-1 flex h-11 shrink-0 items-center rounded-md px-2 active:bg-surface"
                    >
                      Filter zurücksetzen
                    </button>
                  )}
                </div>
              )
            }
          >
            {venue ? (
              <div ref={venueListRef} className="border-t border-line pb-2">
                {venueMatches.map((info) => (
                  <MatchRow key={info.match.id} info={info} hideVenue detailed bonuses onSelect={() => openMatch(info.match.id)} />
                ))}
              </div>
            ) : (
              <div className="border-t border-line pb-4">
                {visible.map((info) => (
                  <MatchRow key={info.match.id} info={info} onSelect={() => selectVenue(info.venue.id)} />
                ))}
              </div>
            )}
          </BottomSheet>
        )}
      </div>
    </div>
  )
}
