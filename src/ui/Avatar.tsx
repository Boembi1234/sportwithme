import type { KeyboardEvent, MouseEvent } from 'react'
import type { User } from '../domain/types'
import { useAppDataOptional } from '../state/AppData'
import { useUiOptional } from '../state/Ui'

type Size = 24 | 36 | 64

const TEXT: Record<Size, string> = {
  24: 'text-[12px] leading-[16px] font-semibold [font-stretch:88%]',
  36: 't-caption font-semibold',
  64: 't-title',
}

interface AvatarProps {
  user: User
  size?: Size
  /** Spielt selbst: schwarz gefüllt. Schaut zu: grau. */
  playing?: boolean
  /** Weisser Rand, wenn der Avatar etwas überlappt */
  ring?: boolean
  /** Antippen öffnet das Profil (nur bei Freunden). Aus, wo das Bild selbst ein Knopf ist. */
  link?: boolean
}

/** Bei Freunden: Bild antippen öffnet ihr Profil, auch wenn es in einer Zeile mit eigenem Ziel steht */
export function Avatar(props: AvatarProps) {
  const data = useAppDataOptional()
  const ui = useUiOptional()
  const { user, link = true } = props
  const friend = link && ui && data?.world.friends.some((f) => f.id === user.id)
  if (!friend) return <AvatarImage {...props} />
  const open = (e: MouseEvent | KeyboardEvent) => {
    e.stopPropagation()
    e.preventDefault()
    ui.openFriend(user.id)
  }
  return (
    <span
      role="link"
      tabIndex={0}
      aria-label={`Profil von ${user.name}`}
      onClick={open}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && open(e)}
      className="inline-flex shrink-0 cursor-pointer rounded-full active:opacity-70"
    >
      <AvatarImage {...props} />
    </span>
  )
}

function AvatarImage({ user, size = 36, playing = false, ring = false }: AvatarProps) {
  if (user.avatarUrl)
    return (
      <img
        src={user.avatarUrl}
        alt=""
        aria-hidden
        width={size}
        height={size}
        className={['shrink-0 rounded-full bg-surface object-cover', ring ? 'ring-2 ring-paper' : ''].join(' ')}
        style={{ width: size, height: size }}
      />
    )
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={[
        'grid shrink-0 place-items-center rounded-full',
        TEXT[size],
        playing ? 'bg-ink text-paper' : 'bg-surface text-ink',
        ring ? 'ring-2 ring-paper' : '',
      ].join(' ')}
    >
      {user.initials}
    </span>
  )
}

export interface Person {
  user: User
  playing: boolean
}

/** Überlappender Stapel, höchstens drei, danach "+2" als Text */
export function AvatarStack({ people, size = 36 }: { people: Person[]; size?: Size }) {
  if (people.length === 0) return null
  const shown = people.slice(0, 3)
  const rest = people.length - shown.length
  return (
    <span className="flex shrink-0 items-center">
      <span className={['flex', size === 24 ? '-space-x-1' : '-space-x-2'].join(' ')}>
        {shown.map((p) => (
          <Avatar key={p.user.id} user={p.user} size={size} playing={p.playing} ring />
        ))}
      </span>
      {rest > 0 && <span className="t-meta tabular ml-1 text-ink-2">+{rest}</span>}
    </span>
  )
}
