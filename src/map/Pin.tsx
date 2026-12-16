import type { Sport } from '../domain/types'
import { Avatar, type Person } from '../ui/Avatar'
import { SportIcon } from '../ui/SportIcon'

export interface PinData {
  venueId: string
  name: string
  lat: number
  lng: number
  /** Anzahl Spiele in dieser Halle am gewählten Tag */
  count: number
  sport: Sport
  people: Person[]
}

interface PinProps {
  label: string
  /** Anzahl Spiele; ab zwei steht die Zahl statt des Sport-Icons */
  count: number
  sport: Sport
  people: Person[]
  selected: boolean
  onSelect(): void
}

/** Ein Pin steht für eine Halle am gewählten Tag oder für mehrere nahe Hallen. */
export function Pin({ label, count, sport, people, selected, onSelect }: PinProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      className="relative grid size-12 place-items-center"
    >
      <span
        className={[
          'grid place-items-center rounded-full shadow-float transition-[width,height,background-color,color] duration-150 ease-out',
          selected ? 'size-12 bg-accent text-paper' : 'size-10 bg-paper text-ink',
        ].join(' ')}
      >
        {count > 1 ? (
          <span className="t-body-strong tabular">{count}</span>
        ) : (
          <SportIcon sport={sport} size={22} aria-hidden />
        )}
      </span>
      {people.length > 0 && (
        <span className="absolute -bottom-1 left-8 flex -space-x-1">
          {people.slice(0, 2).map((p) => (
            <Avatar key={p.user.id} user={p.user} size={24} playing={p.playing} ring link={false} />
          ))}
        </span>
      )}
    </button>
  )
}
