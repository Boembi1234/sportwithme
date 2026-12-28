import { problemOf } from '../domain/rules'
import { Camera, CaretRight } from '@phosphor-icons/react'
import { confirmAction, showToast } from '../ui/Feedback'
import { useEffect, useRef, useState } from 'react'
import { account, dataSource } from '../data'
import { supabase } from '../data/supabase'
import { disablePush } from '../push'
import { PushSheet, usePushState } from '../ui/PushSheet'
import type { User } from '../domain/types'
import { shrinkPhoto } from '../domain/photo'
import { useAppData } from '../state/AppData'
import { Switch } from '../ui/Switch'
import { useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Sheet } from '../ui/Sheet'
import { LEGAL_TITLE, LegalSheet, type LegalDoc } from '../public/LegalPage'
import { EmailSignIn } from './SignIn'

/** Alte Adresse mit der Konto-ID; damit lässt sich nur eine Anfrage schicken */
export function friendUrl(userId: string) {
  return `${window.location.origin}/freund/${userId}`
}

/** Kurzer Einladungslink mit dem eigenen Code */
export function inviteUrl(code: string) {
  return `${window.location.origin}/i/${encodeURIComponent(code)}`
}

/** An- und Abmelden laden die App neu, weil davon die Datenquelle abhängt */
function restart() {
  window.location.reload()
}

/** Neues Konto oder Anmelden, beides mit E-Mail und Passwort */
function AccountChoice() {
  return (
    <div className="px-4 pb-8">
      <h2 className="t-display">Mitmachen</h2>
      <p className="t-meta mt-1 text-ink-2">Mit Konto siehst du, wo deine echten Freunde spielen und zuschauen. Ohne Konto bleibt die Demo.</p>
      <EmailSignIn />
    </div>
  )
}

/** Einstellungen mit Konto: Name, Foto, Sichtbarkeit, Blockierte, Abmelden, Löschen */
function Settings() {
  const { world, updateProfile, block } = useAppData()
  const me = world.me
  const [name, setName] = useState(me.name)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [isPublic, setPublic] = useState<boolean | null>(null)
  const [blocked, setBlocked] = useState<User[]>([])
  const file = useRef<HTMLInputElement>(null)
  const [legal, setLegal] = useState<LegalDoc | null>(null)
  const [pushOpen, setPushOpen] = useState(false)
  const [push, setPush] = usePushState()

  useEffect(() => {
    if (!account) return
    supabase
      .from('profiles')
      .select('visibility')
      .eq('id', account.id)
      .maybeSingle()
      .then(({ data }) => setPublic(data?.visibility === 'public'))
  }, [])

  useEffect(() => {
    if (!dataSource.getProfile || world.blocks.length === 0) return setBlocked([])
    Promise.all(world.blocks.map((id) => dataSource.getProfile!(id).catch(() => null))).then((list) =>
      setBlocked(list.filter((u): u is User => Boolean(u))),
    )
  }, [world.blocks])

  async function run(task: () => Promise<void>, done: string) {
    setSaving(true)
    setMessage('')
    try {
      await task()
      setMessage(done)
    } catch (error) {
      setMessage(problemOf(error, 'Das hat nicht geklappt. Versuch es nochmals.'))
    }
    setSaving(false)
  }

  return (
    <div className="px-4 pb-8">
      <h2 className="t-display">Einstellungen</h2>

      <div className="mt-6 flex items-center gap-4">
        <Avatar user={me} size={64} />
        <input
          ref={file}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const chosen = e.target.files?.[0]
            e.target.value = ''
            if (!chosen) return
            await run(async () => updateProfile({ avatar: await shrinkPhoto(chosen, 512) }), 'Foto gespeichert.')
          }}
        />
        <div className="flex flex-col gap-1">
          <button type="button" onClick={() => file.current?.click()} className="t-body-strong flex h-11 items-center gap-2">
            <Camera size={20} aria-hidden /> {me.avatarUrl ? 'Anderes Foto' : 'Foto wählen'}
          </button>
          {me.avatarUrl && (
            <button type="button" onClick={() => run(() => updateProfile({ avatar: null }), 'Foto entfernt.')} className="t-meta h-8 text-left text-ink-2">
              Foto entfernen
            </button>
          )}
        </div>
      </div>

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim() && name.trim() !== me.name) void run(() => updateProfile({ name: name.trim() }), 'Name gespeichert.')
        }}
      >
        <label htmlFor="settings-name" className="t-meta-strong">
          Name
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="settings-name"
            value={name}
            maxLength={60}
            autoComplete="name"
            onChange={(e) => setName(e.target.value)}
            className="t-body h-12 min-w-0 flex-1 rounded-md bg-surface px-3 outline-none focus-visible:ring-2 focus-visible:ring-ink"
          />
          <Button type="submit" className="w-auto!" disabled={saving || !name.trim() || name.trim() === me.name}>
            Speichern
          </Button>
        </div>
      </form>

      <div className="mt-6 flex items-center gap-3 border-y border-line py-3">
        <div className="min-w-0 flex-1">
          <p className="t-body-strong">Profil öffentlich</p>
          <p className="t-meta text-ink-2">
            {isPublic
              ? 'Alle finden dich und können dir folgen. Wer dir folgt, sieht deine Spiele und Resultate.'
              : 'In der Suche finden dich nur Freunde und Teamkollegen. Freunden deiner Freunde wirst du vorgeschlagen.'}{' '}
            Fotos, Notizen und Check-ins sehen nur Freunde.
          </p>
        </div>
        <Switch
          label="Profil öffentlich"
          checked={Boolean(isPublic)}
          onChange={(on) =>
            run(async () => {
              const { error } = await supabase.from('profiles').update({ visibility: on ? 'public' : 'crew' }).eq('id', account!.id)
              if (error) throw error
              setPublic(on)
            }, on ? 'Dein Profil ist jetzt öffentlich.' : 'Dein Profil ist wieder privat. Wer dir folgt, sieht nichts mehr.')
          }
        />
      </div>
      <button type="button" onClick={() => setPushOpen(true)} className="flex min-h-14 w-full items-center gap-3 border-b border-line py-3 text-left active:bg-surface">
        <span className="t-body-strong flex-1">Mitteilungen</span>
        <span className="t-body text-ink-2">{push === 'on' ? 'Ein' : 'Aus'}</span>
        <CaretRight size={18} aria-hidden className="text-ink-3" />
      </button>
      <PushSheet open={pushOpen} state={push} onState={setPush} onClose={() => setPushOpen(false)} />
      <div className="flex min-h-14 items-center gap-3 border-b border-line py-3">
        <p className="t-body-strong flex-1">Sprache</p>
        <p className="t-body text-ink-2">Deutsch</p>
      </div>

      <h3 className="t-title mt-8">Blockiert</h3>
      {blocked.length === 0 ? (
        <p className="t-meta mt-1 text-ink-2">Du hast niemanden blockiert.</p>
      ) : (
        <ul className="mt-1">
          {blocked.map((user) => (
            <li key={user.id} className="flex min-h-14 items-center gap-3 py-2">
              <Avatar user={user} />
              <span className="t-body-strong min-w-0 flex-1 truncate">{user.name}</span>
              <button type="button" onClick={() => run(() => block(user.id, false), `${user.name} ist nicht mehr blockiert.`)} className="t-meta-strong h-11 px-2">
                Aufheben
              </button>
            </li>
          ))}
        </ul>
      )}

      {message && (
        <p role="status" className="t-meta mt-6 rounded-md bg-surface p-3">
          {message}
        </p>
      )}

      <div className="mt-8 border-t border-line">
        {(['datenschutz', 'regeln', 'kontakt'] as const).map((d) => (
          <button key={d} type="button" onClick={() => setLegal(d)} className="t-body-strong flex h-14 w-full items-center border-b border-line text-left active:bg-surface">
            <span className="flex-1">{LEGAL_TITLE[d]}</span>
            <CaretRight size={18} aria-hidden className="text-ink-3" />
          </button>
        ))}
      </div>
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />

      <Button className="mt-8" onClick={signOut}>
        Abmelden
      </Button>
      <button
        type="button"
        disabled={saving}
        onClick={async () => {
          const ok = await confirmAction({
            title: 'Konto endgültig löschen?',
            text: 'Dein Profil, deine Check-ins, Resultate, Wettkämpfe, Fotos und Kommentare werden gelöscht. Das lässt sich nicht rückgängig machen.',
            action: 'Konto löschen',
          })
          if (!ok) return
          await run(async () => {
            await dataSource.deleteAccount!()
            await signOut()
          }, 'Konto gelöscht.')
        }}
        className="t-body-strong mt-2 h-11 w-full text-fan-text active:opacity-60"
      >
        Konto löschen
      </button>
    </div>
  )
}

export function AccountSheet() {
  const { accountOpen, closeAccount } = useUi()
  if (!accountOpen) return null
  return (
    <Sheet open onClose={closeAccount} label={account ? 'Einstellungen' : 'Konto'}>
      {account ? <Settings /> : <AccountChoice />}
    </Sheet>
  )
}

export async function signOut() {
  // Zuerst das Gerät abmelden, solange das Konto noch gilt
  await disablePush().catch(() => undefined)
  await supabase.auth.signOut()
  restart()
}

/** Geöffneter alter Freundes-Link: Person anzeigen und Freundschaft anfragen */
function FriendBody({ userId, onClose }: { userId: string; onClose(): void }) {
  const { requestFriend } = useAppData()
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
        <p className="t-meta mt-1 text-ink-2">Mit einem Konto kannst du dieser Person eine Freundschaftsanfrage schicken.</p>
        <Button variant="primary" className="mt-6" onClick={openAccount}>
          Anmelden oder Konto erstellen
        </Button>
      </div>
    )

  if (userId === account.id)
    return (
      <div className="px-4 pb-8">
        <h2 className="t-display">Dein eigener Link</h2>
        <p className="t-meta mt-1 text-ink-2">Wer ihn öffnet, kann dir eine Freundschaftsanfrage schicken.</p>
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
            const status = await requestFriend(userId)
            showToast(status === 'accepted' ? `Du und ${person.name.split(' ')[0]} seid jetzt befreundet.` : 'Anfrage geschickt.')
            onClose()
          } catch (error) {
            setMessage("Das hat nicht geklappt. Versuch es nochmals.")
          }
        }}
      >
        Freundschaft anfragen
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
