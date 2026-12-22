import { CaretDown } from '@phosphor-icons/react'
import { useState } from 'react'
import { now } from '../domain/clock'
import { formatDateShort } from '../domain/dates'
import { teamResultLine, teamResults, type TeamResult } from '../domain/teamResults'
import type { User } from '../domain/types'
import type { World } from '../domain/world'
import { AvatarStack } from './Avatar'

/** Zugeklappt nur die letzten zwei, sonst verdrängt die Liste die Posts */
const FEW = 2

/** Resultate, zu denen von diesen Personen noch niemand etwas gepostet hat */
export function TeamResults({ results, onOpen, className = '' }: { results: TeamResult[]; onOpen(matchId: string): void; className?: string }) {
  const [open, setOpen] = useState(false)
  const more = results.length - FEW
  if (results.length === 0) return null
  return (
    <div className={`card mx-4 overflow-hidden ${className}`}>
      <ul className="divide-y divide-line">
        {(open ? results : results.slice(0, FEW)).map((item) => {
          const { info } = item
          const result = info.result!
          return (
            <li key={info.match.id}>
              <button type="button" onClick={() => onOpen(info.match.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface">
                <span className="min-w-0 flex-1">
                  <span className="t-body-strong block">{teamResultLine(item)}</span>
                  <span className="t-meta block text-ink-2">
                    {info.home.name} gegen {info.away.name}, {formatDateShort(info.start)}
                  </span>
                </span>
                <span className="t-title tabular shrink-0">
                  {result.home}:{result.away}
                </span>
                <AvatarStack people={item.people.map((user) => ({ user, playing: true }))} />
              </button>
            </li>
          )
        })}
      </ul>
      {more > 0 && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="t-meta-strong flex h-11 w-full items-center justify-center gap-1 border-t border-line active:bg-surface"
        >
          {open ? 'Weniger zeigen' : more === 1 ? 'Noch 1 Resultat' : `${more} weitere zeigen`}
          <CaretDown size={16} aria-hidden className={open ? 'rotate-180' : ''} />
        </button>
      )}
    </div>
  )
}

/** Im Profil: die Teamresultate der letzten zwei Monate, zu denen die Person nichts gepostet hat */
export function ProfileTeamResults({ world, user, onOpen }: { world: World; user: User; onOpen(matchId: string): void }) {
  const results = teamResults(world, now(), (u) => u.id === user.id, 60)
  if (results.length === 0) return null
  return (
    <section className="mt-8">
      <h3 className="t-title px-4">Resultate vom Team</h3>
      <TeamResults results={results} onOpen={onOpen} className="mt-2" />
    </section>
  )
}
