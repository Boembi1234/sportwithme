import { Check, DotsThree } from '@phosphor-icons/react'
import { useState } from 'react'
import { now } from '../domain/clock'
import { problemOf } from '../domain/rules'
import { matchToStart, myCheer, startWhenInline, contestToStart, type Start } from '../domain/starts'
import { contestById } from '../domain/contests'
import type { User } from '../domain/types'
import type { CheerEntry, World } from '../domain/world'
import { useAppData } from '../state/AppData'
import { useUi, type CheerRef } from '../state/Ui'
import { Murmel } from './Art'
import { Avatar } from './Avatar'
import { Button } from './Button'
import { showToast } from './Feedback'
import { FIELD } from './Field'
import { ReportMenu, type MenuTarget } from './ReportMenu'
import { Sheet } from './Sheet'

/** Grenze wie in der Datenbank (supabase/cheer.sql) */
const CHEER_MAX = 80
const FAILED = 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.'

const first = (user: User) => user.name.split(' ')[0]
/** Den Satz lesen nur Freunde, nicht Teamkollegen oder Leute, denen ich folge */
const isFriend = (user: User) => !user.viaTeam && !user.followed

function useCheer() {
  const { setCheer, cheerContest } = useAppData()
  return async (start: Start, on: boolean, body?: string) => {
    if (start.contest) return cheerContest(start.contest.id, on, body)
    if (start.match) for (const user of start.people) await setCheer(start.match.match.id, user.id, on, isFriend(user) ? body : undefined)
  }
}

/** Anfeuern mit einem Tipp; danach geht das Sheet auf, für einen Satz dazu */
export function CheerButton({ start, size = 'small', dark = false }: { start: Start; size?: 'small' | 'large'; dark?: boolean }) {
  const { world } = useAppData()
  const { openCheer } = useUi()
  const cheer = useCheer()
  const [busy, setBusy] = useState(false)
  if (start.people.length === 0) return null
  const mine = myCheer(start, world.me.id)
  const names = start.people.map(first).join(' und ')
  const near = start.people.some(isFriend)

  async function tap() {
    if (mine && near) return openCheer(refOf(start))
    setBusy(true)
    try {
      await cheer(start, !mine)
      if (!mine && near) openCheer(refOf(start))
      else showToast(mine ? 'Zurückgenommen.' : `Du feuerst ${names} an.`)
    } catch (error) {
      showToast(problemOf(error, FAILED))
    }
    setBusy(false)
  }

  const label = mine ? 'Angefeuert' : 'Anfeuern'
  const icon = mine ? <Check size={size === 'large' ? 20 : 16} weight="bold" aria-hidden /> : undefined
  if (size === 'large')
    return (
      <Button variant={mine ? (dark ? 'secondary' : 'selected') : dark ? 'gold' : 'primary'} disabled={busy} icon={icon} aria-label={`${label}: ${names}`} onClick={() => void tap()} className="w-auto!">
        {label}
      </Button>
    )
  return (
    <button
      type="button"
      disabled={busy}
      aria-label={`${label}: ${names}`}
      onClick={() => void tap()}
      className={['t-meta-strong flex h-11 shrink-0 items-center gap-1 rounded-full px-4', mine ? 'bg-surface text-ink active:bg-line' : 'bg-accent text-paper active:bg-accent-pressed'].join(' ')}
    >
      {icon}
      {label}
    </button>
  )
}

const refOf = (start: Start): CheerRef => (start.contest ? { contestId: start.contest.id } : { matchId: start.match!.match.id })

function startOf(world: World, ref: CheerRef): Start | null {
  if (ref.contestId) {
    const contest = contestById(world, ref.contestId)
    return contest && contest.user.id !== world.me.id ? contestToStart(contest) : null
  }
  const info = ref.matchId ? world.matchById.get(ref.matchId) : undefined
  return info ? matchToStart(world, info) : null
}

/** Nach dem Anfeuern: ein Satz dazu, freiwillig */
export function CheerSheet() {
  const { world } = useAppData()
  const { cheer, closeCheer } = useUi()
  const start = cheer ? startOf(world, cheer) : null
  // Inhalt bleibt während der Ausblendung stehen
  const [last, setLast] = useState<Start | null>(null)
  if (start && start.key !== last?.key) setLast(start)
  const shown = start ?? last
  if (!shown) return null
  return (
    <Sheet open={start !== null} onClose={closeCheer} label={`Anfeuern: ${shown.people.map(first).join(' und ')}`}>
      <CheerForm key={shown.key} start={shown} onDone={closeCheer} />
    </Sheet>
  )
}

function CheerForm({ start, onDone }: { start: Start; onDone(): void }) {
  const { world } = useAppData()
  const cheer = useCheer()
  const old = myCheer(start, world.me.id)
  const [body, setBody] = useState(old?.body ?? '')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const names = start.people.map(first)
  const one = names.length === 1
  const lines = [one ? `Hopp ${names[0]}!` : 'Hopp zusammen!', one ? 'Zeig, was du kannst!' : 'Zeigt, was ihr könnt!', 'Ich drücke die Daumen.', 'Viel Glück!']
  const text = body.trim()
  const changed = text !== (old?.body ?? '')

  async function run(on: boolean) {
    setBusy(true)
    setProblem('')
    try {
      await cheer(start, on, text || undefined)
      showToast(on ? 'Dein Satz ist da.' : 'Zurückgenommen.')
      onDone()
    } catch (error) {
      setProblem(problemOf(error, FAILED))
      setBusy(false)
    }
  }

  return (
    <form
      className="px-4 pb-8"
      onSubmit={(e) => {
        e.preventDefault()
        if (changed) void run(true)
        else onDone()
      }}
    >
      <Murmel name="pfeift" className="mx-auto h-44 w-auto" />
      <h2 className="t-display mt-4">Du feuerst {names.join(' und ')} an</h2>
      <p className="t-body mt-1 text-ink-2">
        {start.what}, {startWhenInline(start, now())}. Ein Satz dazu ist freiwillig, lesen können ihn nur Freunde.
      </p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Vorschläge">
        {lines.map((line) => (
          <button
            key={line}
            type="button"
            aria-pressed={text === line}
            onClick={() => setBody(text === line ? '' : line)}
            className={['t-meta-strong h-11 rounded-full px-4', text === line ? 'bg-ink text-paper' : 'bg-surface active:bg-line'].join(' ')}
          >
            {line}
          </button>
        ))}
      </div>
      <input
        aria-label="Dein Satz"
        value={body}
        maxLength={CHEER_MAX}
        autoComplete="off"
        enterKeyHint="send"
        placeholder="Oder in deinen Worten"
        onChange={(e) => setBody(e.target.value)}
        className={`${FIELD} mt-3 block`}
      />
      {problem && (
        <p role="alert" className="t-meta mt-3 text-fan-text">
          {problem}
        </p>
      )}
      <Button type="submit" variant="primary" disabled={busy} className="mt-6">
        {changed && text ? 'Satz senden' : 'Fertig'}
      </Button>
      <Button variant="quiet" disabled={busy} className="mt-2" onClick={() => void run(false)}>
        Doch nicht anfeuern
      </Button>
    </form>
  )
}

/** Wer anfeuert und mit welchem Satz; unbekannte Personen nur als Zahl */
export function CheerList({ cheers }: { cheers: CheerEntry[] }) {
  const { world } = useAppData()
  const [menu, setMenu] = useState<MenuTarget | null>(null)
  const known = cheers.filter((c): c is CheerEntry & { user: User } => c.user !== null).sort((a, b) => Number(Boolean(b.body)) - Number(Boolean(a.body)))
  const others = cheers.length - known.length
  return (
    <>
      <ul className="divide-y divide-line">
        {known.map((c) => {
          const mine = c.user.id === world.me.id
          return (
            <li key={c.id} className="flex min-h-14 items-center gap-3 py-2">
              <Avatar user={c.user} />
              <span className="min-w-0 flex-1">
                <span className="t-body-strong block truncate">{mine ? 'Du' : c.user.name}</span>
                {c.body && <span className="t-body block break-words">{c.body}</span>}
              </span>
              {c.body && !mine && (
                <button
                  type="button"
                  aria-label={`Satz von ${c.user.name} melden oder blockieren`}
                  onClick={() => setMenu({ user: c.user, type: 'comment', id: c.id })}
                  className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-2 active:bg-surface"
                >
                  <DotsThree size={24} aria-hidden />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {others > 0 && (
        <p className="t-meta py-2 text-ink-2">
          {known.length > 0 ? 'Und ' : ''}
          {others} {others === 1 ? 'Person' : 'Personen'}, die du nicht kennst
        </p>
      )}
      <ReportMenu target={menu} onClose={() => setMenu(null)} />
    </>
  )
}
