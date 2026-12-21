import { t } from '../i18n'
import { CalendarBlank, House, Plus, Stamp, UserCircle, type Icon } from '@phosphor-icons/react'

export type TabId = 'crew' | 'fanzone' | 'sammlung' | 'profil'

const LEFT: { id: TabId; label: string; icon: Icon }[] = [
  { id: 'crew', label: t('tab.home'), icon: House },
  { id: 'fanzone', label: t('tab.games'), icon: CalendarBlank },
]
const RIGHT: { id: TabId; label: string; icon: Icon }[] = [
  { id: 'sammlung', label: t('tab.collection'), icon: Stamp },
  { id: 'profil', label: t('tab.profile'), icon: UserCircle },
]

/** Zahl am Tab, z. B. offene Einladungen an Home */
export type TabBadges = Partial<Record<TabId, { count: number; label: string }>>

export function TabBar({ active, onChange, onPost, badges = {} }: { active: TabId; onChange(tab: TabId): void; onPost(): void; badges?: TabBadges }) {
  const tab = ({ id, label, icon: IconComponent }: (typeof LEFT)[number]) => {
    const current = id === active
    const badge = badges[id]
    return (
      <li key={id} className="flex-1">
        <button
          type="button"
          aria-current={current ? 'page' : undefined}
          onClick={() => onChange(id)}
          aria-label={badge && badge.count > 0 ? `${label}, ${badge.label}` : undefined}
          className={['t-caption flex h-full w-full flex-col items-center justify-center gap-1', current ? 'text-ink' : 'text-ink-3'].join(' ')}
        >
          <span className="relative">
            <IconComponent size={24} weight={current ? 'fill' : 'regular'} aria-hidden />
            {badge && badge.count > 0 && (
              <span aria-hidden className="t-caption tabular absolute -right-2.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 font-semibold text-ink ring-2 ring-paper">
                {badge.count}
              </span>
            )}
          </span>
          {label}
        </button>
      </li>
    )
  }
  return (
    <nav aria-label={t('nav.main')} className="shrink-0 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-1">
      {/* Plus in der Mitte: links und rechts je eine gleich breite Hälfte */}
      <ul className="flex h-16 rounded-lg bg-paper shadow-float">
        <li className="flex flex-1">
          <ul className="flex flex-1">{LEFT.map(tab)}</ul>
        </li>
        <li className="flex w-20 items-center justify-center">
          {/* Das Plus ist die Hauptaktion: posten als Fan oder als Spieler */}
          <button
            type="button"
            aria-label={t('tab.post')}
            onClick={onPost}
            className="grid size-12 place-items-center rounded-full bg-accent text-paper active:bg-accent-pressed"
          >
            <Plus size={28} weight="bold" aria-hidden />
          </button>
        </li>
        <li className="flex flex-1">
          <ul className="flex flex-1">{RIGHT.map(tab)}</ul>
        </li>
      </ul>
    </nav>
  )
}
