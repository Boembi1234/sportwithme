import { useState } from 'react'
import { supabase } from '../data/supabase'
import { OPERATOR } from '../domain/operator'
import { LegalSheet, type LegalDoc } from '../public/LegalPage'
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

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-Mail oder Passwort stimmt nicht.',
  user_already_exists: 'Mit dieser E-Mail gibt es schon ein Konto. Melde dich an.',
  email_not_confirmed: 'Die E-Mail-Adresse ist noch nicht bestätigt. Schau in dein Postfach.',
  validation_failed: 'Diese E-Mail-Adresse sieht nicht richtig aus.',
  email_address_invalid: 'Diese E-Mail-Adresse sieht nicht richtig aus.',
  over_email_send_rate_limit: 'Gerade ging schon eine Mail raus. Warte einen Moment und versuch es nochmals.',
  over_request_rate_limit: 'Gerade gab es zu viele Versuche. Versuch es in ein paar Minuten wieder.',
  otp_expired: 'Der Code stimmt nicht oder ist abgelaufen.',
  same_password: 'Das ist dein bisheriges Passwort. Nimm ein anderes.',
  weak_password: 'Dieses Passwort ist zu einfach. Nimm ein längeres.',
}
const FAILED = 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.'
const say = (error: { code?: string }) => MESSAGES[error.code ?? ''] ?? FAILED

const Message = ({ children }: { children: string }) =>
  children ? (
    <p role="status" className="t-meta mt-3 rounded-md bg-surface p-3">
      {children}
    </p>
  ) : null

function PasswordForm({ initial }: { initial: 'signIn' | 'signUp' }) {
  const [mode, setMode] = useState<'signIn' | 'signUp' | 'reset'>(initial)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [legal, setLegal] = useState<LegalDoc | null>(null)
  const ready = email.includes('@') && password.length >= 8 && (mode === 'signIn' || name.trim().length >= 2)

  if (mode === 'reset') return <ResetForm email={email} setEmail={setEmail} onBack={() => setMode('signIn')} />

  function change(next: typeof mode) {
    setMode(next)
    setMessage('')
  }

  async function submit() {
    setBusy(true)
    setMessage('')
    const { data, error } =
      mode === 'signUp'
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    // Lehnt der Wortfilter den Namen ab, meldet Supabase nur einen Serverfehler
    if (error?.status === 500 && mode === 'signUp') return setMessage('Das Konto liess sich nicht anlegen. Prüfe deinen Namen und versuch es nochmals.')
    if (error) return setMessage(say(error))
    // Verlangt das Projekt eine Bestätigung per E-Mail, gibt es noch keine Sitzung
    if (!data.session) return setMessage('Fast fertig: Bestätige deine E-Mail-Adresse über den Link in deinem Postfach und melde dich dann an.')
    restart()
  }

  return (
    <div>
      <div className="mt-4 flex gap-2">
        <Chip active={mode === 'signUp'} onToggle={() => change('signUp')}>
          Neues Konto
        </Chip>
        <Chip active={mode === 'signIn'} onToggle={() => change('signIn')}>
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
      <Message>{message}</Message>
      {/* Ohne Mail-Dienst käme der Code nie an */}
      {mode === 'signIn' && OPERATOR.mailService && (
        <button type="button" onClick={() => change('reset')} className="t-meta-strong mx-auto mt-2 flex h-11 items-center px-4">
          Passwort vergessen?
        </button>
      )}
      {mode === 'signUp' && (
        <p className="t-meta mt-3 text-center text-ink-2">
          Ab 13 Jahren. Es gelten die <LegalLink onClick={() => setLegal('regeln')}>Regeln</LegalLink> und der{' '}
          <LegalLink onClick={() => setLegal('datenschutz')}>Datenschutz</LegalLink>.
        </p>
      )}
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
    </div>
  )
}

const LegalLink = ({ onClick, children }: { onClick(): void; children: string }) => (
  <button type="button" onClick={onClick} className="-my-2 py-2 font-semibold text-ink underline underline-offset-2">
    {children}
  </button>
)

/**
 * Neues Passwort mit einem Code aus der Mail statt mit einem Link: Ein Link
 * ginge im Browser auf und nicht in der App auf dem Startbildschirm.
 */
function ResetForm({ email, setEmail, onBack }: { email: string; setEmail(email: string): void; onBack(): void }) {
  const [sent, setSent] = useState(false)
  // Der Code gilt nur einmal; scheitert danach das Passwort, braucht es ihn nicht nochmals
  const [checked, setChecked] = useState(false)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function send() {
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim())
    setBusy(false)
    if (error) return setMessage(say(error))
    if (sent) setMessage('Der neue Code ist unterwegs. Der alte gilt nicht mehr.')
    setSent(true)
  }

  async function save() {
    setBusy(true)
    setMessage('')
    if (!checked) {
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'recovery' })
      if (error) {
        setBusy(false)
        return setMessage(say(error))
      }
      setChecked(true)
    }
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setMessage(say(error))
    restart()
  }

  return (
    <div>
      <h2 className="t-title mt-4">Neues Passwort setzen</h2>
      {sent ? (
        <>
          <p className="t-body mt-1 text-ink-2">Gibt es zu {email.trim()} ein Konto, ist ein Code unterwegs. Schau auch im Spam nach.</p>
          {!checked && (
            <Field label="Code aus der Mail" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          )}
          <Field label="Neues Passwort, mindestens 8 Zeichen" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button variant="primary" className="mt-6" disabled={busy || password.length < 8 || (!checked && code.length < 6)} onClick={save}>
            {busy ? 'Einen Moment …' : 'Passwort speichern'}
          </Button>
        </>
      ) : (
        <>
          <p className="t-body mt-1 text-ink-2">Wir schicken dir einen Code per Mail.</p>
          <Field label="E-Mail" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button variant="primary" className="mt-6" disabled={busy || !email.includes('@')} onClick={send}>
            {busy ? 'Einen Moment …' : 'Code schicken'}
          </Button>
        </>
      )}
      <Message>{message}</Message>
      <div className="mt-2 flex justify-center gap-2">
        {sent && !checked && (
          <button type="button" disabled={busy} onClick={send} className="t-meta-strong flex h-11 items-center px-4">
            Neuen Code schicken
          </button>
        )}
        <button type="button" onClick={onBack} className="t-meta-strong flex h-11 items-center px-4">
          Zurück zum Anmelden
        </button>
      </div>
    </div>
  )
}
