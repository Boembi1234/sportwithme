import { useState } from 'react'
import { supabase } from '../data/supabase'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field } from '../ui/Field'

/** Zurück an dieselbe Stelle, ohne Tab und Uhr-Parameter */
export function here() {
  return `${window.location.origin}${window.location.pathname}`
}

/**
 * Anmelden mit E-Mail und Passwort. Das Projekt bestätigt Adressen ohne
 * Mail, darum ist man nach «Konto erstellen» sofort drin. Der frühere Weg
 * über einen Link per E-Mail ist bewusst weg, weil er verwirrt hat.
 * redirect bleibt für die Aufrufer: Nach dem Anmelden lädt die Seite neu
 * und bleibt dort, wo man war.
 */
export function EmailSignIn({ start = 'link' }: { redirect?: string; start?: 'link' | 'password' }) {
  return <PasswordForm initial={start === 'password' ? 'signIn' : 'signUp'} />
}

/** An- und Abmelden laden die App neu, weil davon die Datenquelle abhängt */
function restart() {
  window.location.reload()
}

const PASSWORD_MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'E-Mail oder Passwort stimmt nicht.',
  'User already registered': 'Mit dieser E-Mail gibt es schon ein Konto. Melde dich an.',
  'Email not confirmed': 'Die E-Mail-Adresse ist noch nicht bestätigt. Schau in dein Postfach.',
  'Unable to validate email address: invalid format': 'Diese E-Mail-Adresse sieht nicht richtig aus.',
  'email rate limit exceeded': 'Gerade gab es zu viele Versuche. Versuch es in einer Stunde wieder.',
}

function PasswordForm({ initial }: { initial: 'signIn' | 'signUp' }) {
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
      {message && (
        <p role="status" className="t-meta mt-3 rounded-md bg-surface p-3">
          {message}
        </p>
      )}
    </div>
  )
}

