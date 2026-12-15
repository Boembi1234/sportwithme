import { useEffect, useState } from 'react'
import { account, dataSource } from '../data'
import { supabase } from '../data/supabase'
import type { User } from '../domain/types'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field } from '../ui/Field'
import { Sheet } from '../ui/Sheet'

/** Adresse, über die mich jemand als Freund hinzufügt */
export function friendUrl(userId: string) {
  return `${window.location.origin}/freund/${userId}`
}

/** An- und Abmelden laden die App neu, weil davon die Datenquelle abhängt */
function restart() {
  window.location.reload()
}

const MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'E-Mail oder Passwort stimmt nicht.',
  'User already registered': 'Mit dieser E-Mail gibt es schon ein Konto. Melde dich an.',
  'Email not confirmed': 'Die E-Mail-Adresse ist noch nicht bestätigt. Schau in dein Postfach.',
}

function AccountForm() {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signUp')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const ready = email.includes('@') && password.length >= 8 && (mode === 'signIn' || name.trim().length >= 2)

  async function submit() {
    setBusy(true)
    setMessage('')
    const { data, error } =
      mode === 'signUp'
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) return setMessage(MESSAGES[error.message] ?? `Das hat nicht geklappt: ${error.message}`)
    // Verlangt das Projekt eine Bestätigung per E-Mail, gibt es noch keine Sitzung
    if (!data.session) return setMessage('Fast fertig: Bestätige deine E-Mail-Adresse über den Link in deinem Postfach und melde dich dann an.')
    restart()
  }

  return (
    <div className="px-4 pb-8">
      <h2 className="t-display">{mode === 'signUp' ? 'Konto erstellen' : 'Anmelden'}</h2>
      <p className="t-meta mt-1 text-ink-2">
        Mit Konto siehst du die Spiele und Check-ins deiner echten Freunde. Ohne Konto bleibt die Demo mit Beispielfreunden.
      </p>
      <div className="mt-4 flex gap-2">
        <Chip active={mode === 'signUp'} onToggle={() => setMode('signUp')}>
          Neues Konto
        </Chip>
        <Chip active={mode === 'signIn'} onToggle={() => setMode('signIn')}>
          Ich habe ein Konto
        </Chip>
      </div>
      {mode === 'signUp' && <Field label="Vor- und Nachname" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
      <Field label="E-Mail" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Field
        label={mode === 'signUp' ? 'Passwort, mindestens 8 Zeichen' : 'Passwort'}
        type="password"
        autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Button variant="primary" className="mt-6" disabled={!ready || busy} onClick={submit}>
        {busy ? 'Einen Moment …' : mode === 'signUp' ? 'Konto erstellen' : 'Anmelden'}
      </Button>
      {message && (
        <p role="status" className="t-meta mt-3 rounded-md bg-surface p-3">
          {message}
        </p>
      )}
    </div>
  )
}

export function AccountSheet() {
  const { accountOpen, closeAccount } = useUi()
  if (!accountOpen) return null
  return (
    <Sheet open onClose={closeAccount} label="Konto">
      <AccountForm />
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
