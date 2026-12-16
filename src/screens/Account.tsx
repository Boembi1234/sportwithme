import { useEffect, useState } from 'react'
import { account, dataSource } from '../data'
import { supabase } from '../data/supabase'
import type { User } from '../domain/types'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { EmailSignIn } from './SignIn'

/** Adresse, über die mich jemand als Freund hinzufügt */
export function friendUrl(userId: string) {
  return `${window.location.origin}/freund/${userId}`
}

/** An- und Abmelden laden die App neu, weil davon die Datenquelle abhängt */
function restart() {
  window.location.reload()
}

/** Standard ist der Link per E-Mail; Konten mit Passwort gehen weiterhin */
function AccountChoice() {
  return (
    <div className="px-4 pb-8">
      <h2 className="t-display">Mitmachen</h2>
      <p className="t-meta mt-1 text-ink-2">Mit Konto siehst du, wo deine echten Freunde spielen und zuschauen. Ohne Konto bleibt die Demo.</p>
      <EmailSignIn />
    </div>
  )
}

export function AccountSheet() {
  const { accountOpen, closeAccount } = useUi()
  if (!accountOpen) return null
  return (
    <Sheet open onClose={closeAccount} label="Konto">
      <AccountChoice />
    </Sheet>
  )
}

export async function signOut() {
  await supabase.auth.signOut()
  restart()
}

/** Geöffneter Freundes-Link: Person anzeigen und Freundschaft schliessen */
function FriendBody({ userId, onClose }: { userId: string; onClose(): void }) {
  const { openAccount } = useUi()
  const [person, setPerson] = useState<User | null | undefined>(undefined)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!account || !dataSource.getProfile) return
    dataSource.getProfile(userId).then(setPerson, () => setPerson(null))
  }, [userId])

  if (!account)
    return (
      <div className="px-4 pb-8">
        <h2 className="t-display">Freundschaft</h2>
        <p className="t-meta mt-1 text-ink-2">Jemand möchte dich als Freund hinzufügen. Dafür brauchst du ein Konto.</p>
        <Button variant="primary" className="mt-6" onClick={openAccount}>
          Anmelden oder Konto erstellen
        </Button>
      </div>
    )

  if (userId === account.id)
    return (
      <div className="px-4 pb-8">
        <h2 className="t-display">Dein eigener Link</h2>
        <p className="t-meta mt-1 text-ink-2">Schick ihn Freunden. Wer ihn öffnet, kann dich als Freund hinzufügen.</p>
        <Button className="mt-6" onClick={onClose}>
          Schliessen
        </Button>
      </div>
    )

  if (person === undefined) return <p className="t-meta px-4 text-ink-2">Einen Moment …</p>
  if (person === null)
    return (
      <div className="px-4 pb-8">
        <h2 className="t-display">Link ungültig</h2>
        <p className="t-meta mt-1 text-ink-2">Zu diesem Link gibt es kein Konto. Frag nach einem neuen.</p>
      </div>
    )

  return (
    <div className="px-4 pb-8">
      <div className="flex items-center gap-4">
        <Avatar user={person} size={64} />
        <h2 className="t-display min-w-0">{person.name}</h2>
      </div>
      <p className="t-meta mt-4 text-ink-2">
        Als Freunde seht ihr gegenseitig, wo ihr spielt, wohin ihr geht und wo ihr eingecheckt habt.
      </p>
      <Button
        variant="primary"
        className="mt-6"
        onClick={async () => {
          try {
            await dataSource.addFriend!(userId)
            window.location.replace('/#/crew')
          } catch (error) {
            setMessage(`Das hat nicht geklappt: ${(error as Error).message}`)
          }
        }}
      >
        Als Freund hinzufügen
      </Button>
      {message && (
        <p role="status" className="t-meta mt-3 text-ink-2">
          {message}
        </p>
      )}
    </div>
  )
}

export function FriendLinkSheet() {
  const { friendLinkId, closeFriendLink } = useUi()
  if (!friendLinkId) return null
  return (
    <Sheet open onClose={closeFriendLink} label="Freundschaft">
      <FriendBody userId={friendLinkId} onClose={closeFriendLink} />
    </Sheet>
  )
}
