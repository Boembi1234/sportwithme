import { CalendarDots, MapTrifold, UserCircle, UsersThree, type Icon } from '@phosphor-icons/react'

export type TabId = 'crew' | 'karte' | 'spiele' | 'profil'

const TABS: { id: TabId; label: string; icon: Icon }[] = [
  { id: 'crew', label: 'Crew', icon: UsersThree },
  { id: 'karte', label: 'Karte', icon: MapTrifold },
  { id: 'spiele', label: 'Spiele', icon: CalendarDots },
  { id: 'profil', label: 'Profil', icon: UserCircle },
]

export function TabBar({ active, onChange }: { active: TabId; onChange(tab: TabId): void }) {
  return (
    <nav aria-label="Hauptnavigation" className="shrink-0 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)]">
      <ul className="flex h-14">
        {TABS.map(({ id, label, icon: IconComponent }) => {
          const current = id === active
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                aria-current={current ? 'page' : undefined}
                onClick={() => onChange(id)}
                className={[
                  't-caption flex h-full w-full flex-col items-center justify-center gap-1',
                  current ? 'text-ink' : 'text-ink-2',
                ].join(' ')}
              >
                <IconComponent size={24} weight={current ? 'fill' : 'regular'} aria-hidden />
                {label}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
