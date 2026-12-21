import { ArrowSquareOut } from '@phosphor-icons/react'
import { CALENDAR_GUIDE } from '../domain/calendarGuide'
import type { Sport } from '../domain/types'
import { SportArt } from './Art'

/** Anleitung pro Verband: nummerierte Schritte mit Bildschirmfotos, dann Seite öffnen */
export function CalendarGuide({ sport }: { sport: Sport }) {
  const guide = CALENDAR_GUIDE[sport]
  const host = new URL(guide.url).host.replace(/^www\./, '')
  return (
    <section aria-label={`Anleitung ${guide.federation}`} className="card mt-5 p-4">
      <div className="flex items-center gap-3">
        <SportArt sport={sport} size={40} />
        <div className="min-w-0">
          <h3 className="t-title">So geht es bei {guide.federation}</h3>
          <p className="t-meta text-ink-2">
            {guide.result === 'link' ? 'Etwa eine Minute. Du brauchst nur einen Link.' : 'Etwa eine Minute. Du brauchst nur eine Datei.'}
          </p>
        </div>
      </div>
      <a
        href={guide.url}
        target="_blank"
        rel="noreferrer"
        className="t-body-strong mt-4 flex h-13 items-center justify-center gap-2 rounded-full bg-surface active:opacity-70"
      >
        {guide.openLabel ?? `${host} öffnen`}
        <ArrowSquareOut size={20} aria-hidden />
      </a>
      <ol className="mt-5 space-y-5">
        {guide.steps.map((step, index) => (
          <li key={index}>
            <div className="flex gap-3">
              <span aria-hidden className="t-meta-strong grid size-7 shrink-0 place-items-center rounded-full bg-ink text-paper tabular">
                {index + 1}
              </span>
              <p className="t-body pt-0.5">{step.text}</p>
            </div>
            {step.shot && (
              <img
                src={`/guide/${step.shot}`}
                alt=""
                loading="lazy"
                className="ml-10 mt-3 block w-[calc(100%-2.5rem)] rounded-md border border-line object-cover object-top"
              />
            )}
          </li>
        ))}
      </ol>
      {guide.note && <p className="t-meta mt-4 rounded-md bg-surface p-3 text-ink-2">{guide.note}</p>}
    </section>
  )
}
