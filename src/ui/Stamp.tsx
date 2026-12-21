import { useId } from 'react'
import { formatDayMonthNumeric } from '../domain/dates'

interface StampProps {
  venue: string
  city: string
  date: Date
  size?: number
  /** Setzt den Stempel mit einer kurzen Bewegung auf */
  animate?: boolean
  /** Rot ist mein Stempel, die von Freunden sind schwarz */
  tone?: 'mine' | 'neutral'
}

/** Der Stempel nach dem Check-in: das einzige Schmuckelement der App. */
export function Stamp({ venue, city, date, size = 96, animate = false, tone = 'mine' }: StampProps) {
  const id = useId()
  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      role="img"
      aria-label={`Stempel ${venue}, ${formatDayMonthNumeric(date)}`}
      className={['shrink-0 -rotate-8', tone === 'mine' ? 'text-fan-text' : 'text-ink', animate ? 'stamp-in' : ''].join(' ')}
      fill="currentColor"
    >
      <defs>
        {/* oben im Uhrzeigersinn, unten gegenläufig, damit beide Texte aufrecht stehen */}
        <path id={`${id}-top`} d="M 11.5 48 A 36.5 36.5 0 0 1 84.5 48" />
        <path id={`${id}-bottom`} d="M 5 48 A 43 43 0 0 0 91 48" />
      </defs>
      <circle cx="48" cy="48" r="46.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="48" cy="48" r="31" fill="none" stroke="currentColor" strokeWidth="1" />
      <text fontSize="8.5" fontWeight="600" letterSpacing="0.4">
        <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">
          {venue}
        </textPath>
      </text>
      <text fontSize="8.5" fontWeight="600" letterSpacing="0.4">
        <textPath href={`#${id}-bottom`} startOffset="50%" textAnchor="middle">
          {city}
        </textPath>
      </text>
      <text x="48" y="50" textAnchor="middle" fontSize="17" fontWeight="700" style={{ fontStretch: '88%', fontVariantNumeric: 'tabular-nums' }}>
        {formatDayMonthNumeric(date)}
      </text>
      <text x="48" y="61" textAnchor="middle" fontSize="9" fontWeight="500">
        {date.getFullYear()}
      </text>
    </svg>
  )
}
