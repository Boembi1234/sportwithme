import { useState } from 'react'
import { mutualNames } from '../domain/people'
import { problemOf } from '../domain/rules'
import type { Person } from '../domain/types'
import { useAppData } from '../state/AppData'
import { AskFriend } from './AskFriend'
import { Avatar, AvatarStack } from './Avatar'
import { Button } from './Button'
import { showToast } from './Feedback'

/** Folgen oder nicht mehr folgen, mit Rückmeldung */
export function useFollow() {
  const { follow } = useAppData()
  const [busy, setBusy] = useState(false)
  async function set(userId: string, on: boolean, done: string) {
    setBusy(true)
    try {
      await follow(userId, on)
      showToast(done)
    } catch (error) {
      showToast(problemOf(error, 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.'))
    }
    setBusy(false)
  }
  return { busy, set }
}

/** Profil von jemandem, mit dem ich noch nicht verbunden bin */
export function PersonCard({ person }: { person: Person }) {
  const { world } = useAppData()
  const { busy, set } = useFollow()
  const { user, isPublic, mutualIds } = person
  const first = user.name.split(' ')[0]
  const teams = world.teams.filter((t) => user.teamIds.includes(t.id) && !t.guest)
  const mutual = world.friends.filter((u) => mutualIds.includes(u.id))

  return (
    <div className="px-4">
      <div className="flex items-center gap-4">
        <Avatar user={user} size={64} link={false} />
        <div className="min-w-0">
          <h2 className="t-display break-words">{user.name}</h2>
          {teams.length > 0 && <p className="t-meta mt-1 text-ink-2">{teams.map((t) => t.name).join(', ')}</p>}
        </div>
      </div>
      {mutual.length > 0 && (
        <div className="mt-4 flex items-center gap-3">
          <AvatarStack people={mutual.slice(0, 3).map((u) => ({ user: u, playing: false }))} />
          <p className="t-meta min-w-0">Befreundet mit {mutualNames(mutual.map((u) => u.name.split(' ')[0]), mutualIds.length)}</p>
        </div>
      )}
      <div className="mt-6 flex flex-col gap-3">
        <AskFriend user={user} wide />
        {isPublic && (
          <>
            <Button disabled={busy} onClick={() => set(user.id, true, `Du folgst jetzt ${first}.`)}>
              Folgen
            </Button>
            <p className="t-meta text-ink-2">Wenn du folgst, siehst du Spiele und Resultate von {first}. {first} sieht von dir nichts.</p>
          </>
        )}
      </div>
    </div>
  )
}
