import { useState } from 'react'
import { supabase } from '../data/supabase'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field } from '../ui/Field'

const MESSAGES: Record<string, string> = {
  'email rate limit exceeded': 'Gerade wurden zu viele E-Mails verschickt. Versuch es in einer Stunde wieder.',
}

function explain(message: string) {
  return MESSAGES[message] ?? "Das hat nicht geklappt. Versuch es nochmals."
}

/** Zurück an dieselbe Stelle, ohne Tab und Uhr-Parameter */
export function here() {
  return `${window.location.origin}${window.location.pathname}`
}

/**
 * Anmelden ohne Passwort: Supabase schickt einen Link per E-Mail. Neue
 * Konten entstehen dabei von selbst. Ein Code zum Eintippen bräuchte eine
 * eigene E-Mail-Vorlage und damit einen eigenen Mailversand.
 */
export function EmailSignIn({ redirect = here(), start = 'link' }: { redirect?: string; start?: 'link' | 'password' }) {
  const [password, setPassword] = useState(start === 'password')
  const [step, setStep] = useState<'email' | 'sent'>('email')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function send() {
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirect, data: name.trim() ? { name: name.trim() } : undefined },
    })
    setBusy(false)
    if (error) return setMessage(explain(error.message))
    setStep('sent')
  }

  if (password) return <PasswordForm onBack={() => setPassword(false)} initial={start === 'password' ? 'signIn' : 'signUp'} />

  if (step === 'sent')
    return (
      <div>
        <p className="t-body mt-4">
          Wir haben dir eine E-Mail an <span className="font-semibold">{email.trim()}</span> geschickt. Tipp auf den Link darin, dann bist du angemeldet.
        </p>
        <p className="t-meta mt-2 text-ink-2">Sie heisst «Your sign-in link». Schau auch im Spam-Ordner nach.</p>
        <Button className="mt-6" onClick={() => setStep('email')}>
          Andere E-Mail-Adresse
        </Button>
      </div>
    )

  return (
    <div>
      <Field label="Dein Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      <Field label="E-Mail" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <p className="t-caption mt-2 text-ink-2">Kein Passwort nötig. Du bekommst einen Link zum Anmelden.</p>
      <Button variant="primary" className="mt-6" disabled={!email.includes('@') || busy} onClick={send}>
        {busy ? 'Einen Moment …' : 'Link schicken'}
      </Button>
      <button type="button" onClick={() => setPassword(true)} className="t-meta mt-3 h-11 w-full text-ink-2 underline underline-offset-4">
        Lieber mit Passwort
      </button>
      {message && (
        <p role="status" className="t-meta mt-3 rounded-md bg-surface p-3">
          {message}
        </p>
      )}
    </div>
  )
}

/** An- und Abmelden laden die App neu, weil davon die Datenquelle abhängt */
function restart() {
  window.location.reload()
}

const PASSWORD_MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'E-Mail oder Passwort stimmt nicht.',
  'User already registered': 'Mit dieser E-Mail gibt es schon ein Konto. Melde dich an.',
  'Email not confirmed': 'Die E-Mail-Adresse ist noch nicht bestätigt. Schau in dein Postfach.',
}

/** Anmelden mit Passwort: für bestehende Konten und als Ausweg, wenn der Mailversand stockt */
function PasswordForm({ onBack, initial }: { onBack(): void; initial: 'signIn' | 'signUp' }) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>(initial)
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
    if (error) return setMessage(PASSWORD_MESSAGES[error.message] ?? "Das hat nicht geklappt. Versuch es nochmals.")
    // Verlangt das Projekt eine Bestätigung per E-Mail, gibt es noch keine Sitzung
    if (!data.session) return setMessage('Fast fertig: Bestätige deine E-Mail-Adresse über den Link in deinem Postfach und melde dich dann an.')
    restart()
  }

  return (
    <div>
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
      <button type="button" onClick={onBack} className="t-meta mt-3 h-11 w-full text-ink-2 underline underline-offset-4">
        Ohne Passwort, mit Link per E-Mail
      </button>
      {message && (
        <p role="status" className="t-meta mt-3 rounded-md bg-surface p-3">
          {message}
        </p>
      )}
    </div>
  )
}

