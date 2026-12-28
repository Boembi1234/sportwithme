import { useMemo, useState } from 'react'
import { sportYear } from '../domain/contests'
import { now } from '../domain/clock'
import { formatDateShort } from '../domain/dates'
import { plural } from '../domain/player'
import type { User } from '../domain/types'
import type { World } from '../domain/world'
import { useUi } from '../state/Ui'
import { SportGlyph } from './SportGlyph'

const FEW = 5

/** Wettkämpfe einer Person: Anzahl pro Sportart im Kalenderjahr, darunter die Resultate */
export function SportYear({ world, user }: { world: World; user: User }) {
  const { openContest } = useUi()
  const [all, setAll] = useState(false)
  const year = now().getFullYear()
  const rows = useMemo(() => sportYear(world, user.id, year), [world, user.id, year])
  const entries = useMemo(() => world.contests.filter((a) => a.user.id === user.id).sort((a, b) => b.day.getTime() - a.day.getTime() || b.at.getTime() - a.at.getTime()), [world, user.id])
  if (entries.length === 0) return null
  return (
    <section className="mt-6">
      <h3 className="t-title px-5">Wettkämpfe</h3>
      {rows.length > 0 && (
        <>
          <p className="t-meta-strong mt-3 px-5 text-ink-2">{year}</p>
          <ul className="card mx-4 mt-2 divide-y divide-line overflow-hidden">
            {rows.map((r) => (
              <li key={r.sport} className="flex min-h-14 items-center gap-3 px-4 py-2">
                <SportGlyph sport={r.sport} size={24} aria-hidden className="shrink-0" />
                <span className="t-body-strong min-w-0 flex-1 truncate">{r.sport}</span>
                <span className="t-meta tabular shrink-0 text-ink-2">
                  {plural(r.count, 'Wettkampf', 'Wettkämpfe')}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="t-meta-strong mt-4 px-5 text-ink-2">Resultate</p>
      <ul className="card mx-4 mt-2 divide-y divide-line overflow-hidden">
        {(all ? entries : entries.slice(0, FEW)).map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => openContest(a.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface">
              <SportGlyph sport={a.sport} size={24} aria-hidden className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block truncate">{a.result}</span>
                <span className="t-meta block truncate text-ink-2">
                  {a.event}, {formatDateShort(a.day)}
                </span>
              </span>
              {a.photo && <img src={a.photo} alt="" loading="lazy" className="size-10 shrink-0 rounded-sm bg-surface object-cover" />}
            </button>
          </li>
        ))}
      </ul>
      {entries.length > FEW && (
        <button type="button" onClick={() => setAll(!all)} className="t-meta-strong mx-5 h-11 text-ink-2 underline underline-offset-4">
          {all ? 'Weniger zeigen' : `Alle ${entries.length} Resultate`}
        </button>
      )}
    </section>
  )
}
