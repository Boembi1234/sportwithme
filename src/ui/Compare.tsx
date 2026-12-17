import { useMemo } from 'react'
import { compare } from '../domain/compare'
import { now } from '../domain/clock'
import { plural, seasonName, seasonOf } from '../domain/player'
import type { User } from '../domain/types'
import type { World } from '../domain/world'
import { Avatar } from './Avatar'

/** «Ihr im Vergleich»: was ihr gemeinsam erlebt habt und wer in der Saison vorne liegt */
export function Compare({ world, user }: { world: World; user: User }) {
  const at = now()
  const c = useMemo(() => compare(world, user.id, at), [world, user.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const first = user.name.split(' ')[0]
  const total = c.shared.length
  const lines = [
    c.counts.teammates > 0
      ? `${plural(c.counts.teammates, 'Spiel', 'Spiele')} zusammen gespielt${c.winsTogether > 0 ? `, ${plural(c.winsTogether, 'Sieg', 'Siege')}` : ''}`
      : '',
    c.counts.opponents > 0 ? `${c.counts.opponents}-mal gegeneinander` : '',
    c.counts.theyWatched > 0 ? `${first} hat dir ${c.counts.theyWatched}-mal zugeschaut` : '',
    c.counts.iWatched > 0 ? `Du hast ${first} ${c.counts.iWatched}-mal zugeschaut` : '',
    c.counts.fans > 0 ? `${c.counts.fans}-mal zusammen im Publikum` : '',
  ].filter(Boolean)
  if (total === 0 && c.rows.length === 0) return null

  return (
    <section aria-labelledby="compare-title" className="mt-6 px-4">
      <h3 id="compare-title" className="t-title">
        Ihr im Vergleich
      </h3>
      <div className="mt-3 flex items-start gap-4">
        <span className="t-numeral tabular">{total}</span>
        <span className="min-w-0 flex-1 pt-1">
          <span className="t-body-strong block">{total === 1 ? 'gemeinsames Spiel' : 'gemeinsame Spiele'}</span>
          {lines.length > 0 ? (
            lines.map((l) => (
              <span key={l} className="t-meta block text-ink-2">
                {l}
              </span>
            ))
          ) : (
            <span className="t-meta block text-ink-2">Ihr wart noch an keinem Spiel zusammen. Macht eins ab.</span>
          )}
        </span>
      </div>

      {c.rows.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Avatar user={world.me} size={24} link={false} />
              <span className="t-meta-strong">Du</span>
            </span>
            <span className="t-meta text-ink-2">Saison {seasonName(seasonOf(at))}</span>
            <span className="flex items-center gap-2">
              <span className="t-meta-strong">{first}</span>
              <Avatar user={user} size={24} link={false} />
            </span>
          </div>
          <dl className="mt-2">
            {c.rows.map((row) => {
              const sum = row.me + row.them
              const share = sum === 0 ? 50 : (row.me / sum) * 100
              const meLeads = row.me > row.them
              const themLeads = row.them > row.me
              return (
                <div key={row.label} className="grid grid-cols-[40px_1fr_40px] items-center gap-3 py-2">
                  <dd className={['t-title tabular', meLeads ? '' : 'font-normal! text-ink-2'].join(' ')}>{row.me}</dd>
                  <div>
                    <dt className="t-caption text-center text-ink-2">{row.label}</dt>
                    <div aria-hidden className="mt-1 flex h-2 overflow-hidden rounded-full bg-surface">
                      <span className={meLeads ? 'bg-ink' : 'bg-line-strong'} style={{ width: `${share}%` }} />
                      <span className={['ml-0.5 flex-1', themLeads ? 'bg-ink' : 'bg-line-strong'].join(' ')} />
                    </div>
                  </div>
                  <dd className={['t-title tabular text-right', themLeads ? '' : 'font-normal! text-ink-2'].join(' ')}>{row.them}</dd>
                </div>
              )
            })}
          </dl>
        </div>
      )}
    </section>
  )
}
