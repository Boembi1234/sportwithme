import { useEffect, useRef } from 'react'
import { dayKey, formatWeekdayShort } from '../domain/dates'

interface DateStripProps {
  days: Date[]
  selected: string
  /** Tage, an denen Freunde spielen oder hingehen */
  marked: Set<string>
  onSelect(day: string): void
}

export function DateStrip({ days, selected, marked, onSelect }: DateStripProps) {
  const selectedRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    selectedRef.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [selected])

  return (
    <div role="listbox" aria-label="Tag wählen" aria-orientation="horizontal" className="no-scrollbar flex overflow-x-auto px-2">
      {days.map((day) => {
        const key = dayKey(day)
        const isSelected = key === selected
        return (
          <button
            key={key}
            ref={isSelected ? selectedRef : undefined}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={() => onSelect(key)}
            className="relative flex h-16 w-13 shrink-0 flex-col items-center pt-1"
          >
            <span className="t-caption text-ink-2">{formatWeekdayShort(day)}</span>
            <span
              className={[
                't-body-strong tabular mt-0.5 grid size-9 place-items-center rounded-full transition-colors duration-100 ease-out',
                isSelected ? 'bg-ink text-paper' : 'text-ink',
              ].join(' ')}
            >
              {day.getDate()}
            </span>
            {marked.has(key) && <span aria-hidden className="absolute bottom-0 size-1 rounded-full bg-ink" />}
          </button>
        )
      })}
    </div>
  )
}
