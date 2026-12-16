import { useAppData } from '../state/AppData'
import { Avatar } from './Avatar'

/** Das eigene Profil sitzt oben rechts, damit das Plus unten mittig stehen kann */
export function ProfileButton() {
  const { world } = useAppData()
  return (
    <a href="#/profil" aria-label="Profil" className="-mr-1 grid size-11 place-items-center rounded-full active:bg-surface">
      <Avatar user={world.me} />
    </a>
  )
}
