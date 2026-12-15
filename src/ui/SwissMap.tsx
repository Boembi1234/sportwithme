import geo from '../data/geo/cantons.json'
import { CANTON_NAME } from '../domain/cantons'

/** Schweizer Karte: freigeschaltete Kantone in der Akzentfarbe */
export function SwissMap({ unlocked }: { unlocked: Set<string> }) {
  const names = [...unlocked].map((id) => CANTON_NAME[id]).sort((a, b) => a.localeCompare(b, 'de'))
  return (
    <svg
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      role="img"
      aria-label={names.length ? `Freigeschaltete Kantone: ${names.join(', ')}` : 'Noch kein Kanton freigeschaltet'}
      className="block w-full"
    >
      {geo.cantons.map((canton) => (
        <path
          key={canton.id}
          d={canton.d}
          className={unlocked.has(canton.id) ? 'fill-accent' : 'fill-surface'}
          stroke="var(--color-paper)"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      ))}
      {geo.lakes.map((d, i) => (
        <path key={i} d={d} className="fill-paper" />
      ))}
    </svg>
  )
}
