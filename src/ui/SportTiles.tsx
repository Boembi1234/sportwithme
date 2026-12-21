import { SPORT_LABEL, type Sport } from '../domain/types'
import { SportArt } from './Art'

export const ALL_SPORTS: Sport[] = ['unihockey', 'fussball', 'handball', 'volleyball', 'eishockey']

/** Grosse Kacheln, eine pro Sportart: der erste Tipp im Einstieg und beim Team hinzufügen */
export function SportTiles({ onPick, meta }: { onPick(sport: Sport): void; meta?(sport: Sport): string }) {
  return (
    <div role="group" aria-label="Sportart" className="grid grid-cols-2 gap-3">
      {ALL_SPORTS.map((sport) => (
        <button
          key={sport}
          type="button"
          onClick={() => onPick(sport)}
          className="card flex min-h-36 last:odd:col-span-2 flex-col items-center justify-center gap-2 px-3 py-4 text-center transition-transform active:scale-[0.97]"
        >
          <SportArt sport={sport} size={72} />
          <span className="t-body-strong">{SPORT_LABEL[sport]}</span>
          {meta && <span className="t-caption -mt-1 text-ink-2">{meta(sport)}</span>}
        </button>
      ))}
    </div>
  )
}
