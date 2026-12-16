import type { User } from '../domain/types'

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
}

export function Avatar({ user, size = 36, playing = false, ring = false }: AvatarProps) {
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
