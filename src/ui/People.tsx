import { X } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { dataSource } from '../data'
import { mutualLine } from '../domain/people'
import type { Person, User } from '../domain/types'
import { useAppData } from '../state/AppData'
import { Avatar } from './Avatar'
import { AskFriend } from './AskFriend'

const HIDDEN = 'sportwithme:hidden-people'
function readHidden(): string[] {
  try {
    return JSON.parse(localStorage.getItem(HIDDEN) ?? '[]') as string[]
  } catch {
    return []
  }
}

/** Zeile mit Bild, Name und einer Angabe; antippen öffnet das Profil */
export function PersonRow({ user, meta, onOpen, children }: { user: User; meta?: string; onOpen(): void; children?: React.ReactNode }) {
  return (
    <li className="flex min-h-16 items-center gap-2 border-b border-line py-2">
      <button type="button" onClick={onOpen} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left active:opacity-70">
        <Avatar user={user} link={false} />
        <span className="min-w-0">
          <span className="t-body-strong block truncate">{user.name}</span>
          {meta && <span className="t-meta block truncate text-ink-2">{meta}</span>}
        </span>
      </button>
      {children}
    </li>
  )
}

const FEW = 3

/** Freunde von Freunden; ohne Vorschlag erscheint nichts */
export function Suggestions({ onOpen, empty = null }: { onOpen(user: User): void; empty?: React.ReactNode }) {
  const { world } = useAppData()
  const [people, setPeople] = useState<Person[] | null>(null)
  const [hidden, setHidden] = useState(readHidden)
  const [all, setAll] = useState(false)

  // Einmal beim Öffnen: Wen ich gerade angefragt habe, der bleibt mit «Angefragt» stehen
  useEffect(() => {
    let current = true
    dataSource.getSuggestions().then(
      (list) => current && setPeople(list),
      () => current && setPeople([]),
    )
    return () => {
      current = false
    }
  }, [])

  if (!people) return null
  const list = people.filter((p) => !hidden.includes(p.user.id) && !world.friends.some((u) => u.id === p.user.id))
  if (list.length === 0) return empty

  function hide(id: string) {
    const next = [...hidden, id].slice(-200)
    setHidden(next)
    try {
      localStorage.setItem(HIDDEN, JSON.stringify(next))
    } catch {
      // ignorieren
    }
  }

  return (
    <section className="mt-6">
      <h3 className="t-title">Vielleicht kennst du</h3>
      <ul className="mt-1">
        {(all ? list : list.slice(0, FEW)).map((p) => (
          <PersonRow key={p.user.id} user={p.user} meta={mutualLine(world.friends, p)} onOpen={() => onOpen(p.user)}>
            <AskFriend user={p.user} />
            <button type="button" aria-label={`${p.user.name} nicht mehr vorschlagen`} onClick={() => hide(p.user.id)} className="-mr-3 grid size-11 shrink-0 place-items-center text-ink-2 active:opacity-60">
              <X size={18} aria-hidden />
            </button>
          </PersonRow>
        ))}
      </ul>
      {!all && list.length > FEW && (
        <button type="button" onClick={() => setAll(true)} className="t-meta-strong h-11">
          Alle {list.length} zeigen
        </button>
      )}
    </section>
  )
}
