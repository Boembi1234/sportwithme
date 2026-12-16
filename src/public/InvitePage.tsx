import { CalendarBlank, UsersThree } from '@phosphor-icons/react'
import { useState } from 'react'
import { supabase } from '../data/supabase'
import { formatDateLong, formatTime } from '../domain/dates'
import { EmailSignIn } from '../screens/SignIn'
import { SKIP_WELCOME } from '../screens/Welcome'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { TeamBadge } from '../ui/TeamBadge'
import type { TeamPreview } from '../data/source'

/** Code einer offenen Einladung; wird nach der Anmeldung eingelöst */
export const INVITE_KEY = 'sportwithme:invite'

export interface InvitePreview {
  code: string
  userId: string
  name: string
  initials: string
  avatarUrl: string | null
  friends: number
  next: { start: Date; home: string; away: string; venue: string } | null
}

/** Liest, wer einlädt. `null`, wenn der Code zu niemandem gehört */
export async function loadInvite(code: string): Promise<InvitePreview | null> {
  const { data } = await supabase.rpc('invite_preview', { code })
  const row = (data as Record<string, string | number | null>[] | null)?.[0]
  if (!row) return null
  return {
    code,
    userId: String(row.user_id),
    name: String(row.name ?? ''),
    initials: String(row.initials ?? ''),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    friends: Number(row.friends ?? 0),
    next: row.next_start
      ? { start: new Date(String(row.next_start)), home: String(row.next_home), away: String(row.next_away), venue: String(row.next_venue) }
      : null,
  }
}

/** Code aus /i/<code> oder, für alte Links, /freund/<id> */
export function inviteCodeFromPath(path = window.location.pathname): string | null {
  const m = /^\/(?:i|freund)\/([^/]+)\/?$/.exec(path)
  return m ? decodeURIComponent(m[1]) : null
}

/** Einladungslink ohne Konto: wer einlädt, wann die Person spielt, Mitmachen */
export function InvitePage({ invite }: { invite: InvitePreview }) {
  const first = invite.name.split(' ')[0] || invite.name
  const [joining, setJoining] = useState(false)

  function join() {
    localStorage.setItem(INVITE_KEY, invite.code)
    setJoining(true)
  }

  function browse() {
    localStorage.setItem(INVITE_KEY, invite.code)
    localStorage.setItem(SKIP_WELCOME, '1')
    window.location.replace('/')
  }

  return (
    <div className="mx-auto flex h-full max-w-[430px] flex-col bg-paper">
      <header className="flex h-14 shrink-0 items-center px-4">
        <span className="t-title">Sportwithme</span>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div className="mt-6 flex items-center gap-4">
          <Avatar user={{ id: invite.userId, name: invite.name, initials: invite.initials, avatarUrl: invite.avatarUrl ?? undefined, teamIds: [] }} size={64} />
          <h1 className="t-display min-w-0">{first} lädt dich ein</h1>
        </div>
        <p className="t-body mt-4">Sieh, wann {first} spielt, wie es lief, und komm vorbei.</p>

        {invite.next && (
          <section className="mt-6 rounded-md bg-ink p-4 text-paper" aria-label={`Nächstes Spiel von ${first}`}>
            <p className="t-meta-strong flex items-center gap-2">
              <CalendarBlank size={20} aria-hidden />
              {formatDateLong(invite.next.start)}, {formatTime(invite.next.start)}
            </p>
            <p className="t-title mt-2">{invite.next.home}</p>
            <p className="t-title">{invite.next.away}</p>
            <p className="t-meta mt-1 text-paper/75">{invite.next.venue}</p>
          </section>
        )}
        {invite.friends > 0 && (
          <p className="t-body-strong mt-4 flex items-center gap-2">
            <UsersThree size={20} aria-hidden />
            {invite.friends === 1 ? `1 Freund von ${first} ist schon dabei` : `${invite.friends} Freunde von ${first} sind schon dabei`}
          </p>
        )}

        {joining && (
          <section className="mt-8 border-t border-line pt-6">
            <h2 className="t-title">Mitmachen</h2>
            <p className="t-meta mt-1 text-ink-2">Nach der Anmeldung seid ihr direkt befreundet.</p>
            <EmailSignIn redirect={`${window.location.origin}/i/${encodeURIComponent(invite.code)}`} />
          </section>
        )}
      </main>
      {!joining && (
        <footer className="shrink-0 border-t border-line bg-paper px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <Button variant="primary" onClick={join}>
            Mitmachen
          </Button>
          <button type="button" onClick={browse} className="t-meta mt-1 h-11 w-full text-ink-2 active:opacity-60">
            Erst mal umschauen
          </button>
        </footer>
      )}
    </div>
  )
}

/** Offener Team-Link; wird nach der Anmeldung eingelöst */
export const TEAM_INVITE_KEY = 'sportwithme:team-invite'

/** Code und Platz aus /t/<code>?spot=<id> */
export function teamCodeFromPath(): { code: string; spot?: string } | null {
  const m = /^\/t\/([^/]+)\/?$/.exec(window.location.pathname)
  if (!m) return null
  const spot = new URLSearchParams(window.location.search).get('spot') ?? undefined
  return { code: decodeURIComponent(m[1]), spot }
}

/** Team-Link ohne Konto: welches Team, wie viele dabei, Mitmachen */
export function TeamInvitePage({ preview, code, spot }: { preview: TeamPreview; code: string; spot?: string }) {
  const [joining, setJoining] = useState(false)
  const title = [preview.name, preview.label].filter(Boolean).join(' ')
  const remember = () => localStorage.setItem(TEAM_INVITE_KEY, JSON.stringify({ code, spot }))
  return (
    <div className="mx-auto flex h-full max-w-[430px] flex-col bg-paper">
      <header className="flex h-14 shrink-0 items-center px-4">
        <span className="t-title">Sportwithme</span>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div className="mt-6 flex items-center gap-4">
          <TeamBadge name={preview.name} crestUrl={preview.crestUrl} color={preview.color} size={64} />
          <div className="min-w-0">
            <h1 className="t-display">{title}</h1>
            <p className="t-meta text-ink-2">{preview.league}</p>
          </div>
        </div>
        <p className="t-body mt-6">
          {spot ? 'Dein Platz im Kader wartet. ' : ''}Mit Sportwithme seht ihr eure Spiele, Resultate und wer zuschaut.
        </p>
        {preview.roster > 1 && (
          <div className="mt-4">
            <p className="t-body-strong tabular">
              {preview.claimed} von {preview.roster} dabei
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface">
              <div className="h-full rounded-full bg-ink" style={{ width: `${Math.round((preview.claimed / preview.roster) * 100)}%` }} />
            </div>
          </div>
        )}
        {joining && (
          <section className="mt-8 border-t border-line pt-6">
            <h2 className="t-title">Mitmachen</h2>
            <p className="t-meta mt-1 text-ink-2">Nach der Anmeldung bist du im Team.</p>
            <EmailSignIn redirect={window.location.href} />
          </section>
        )}
      </main>
      {!joining && (
        <footer className="shrink-0 border-t border-line bg-paper px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <Button
            variant="primary"
            onClick={() => {
              remember()
              setJoining(true)
            }}
          >
            Ins Team
          </Button>
          <button
            type="button"
            onClick={() => {
              remember()
              localStorage.setItem(SKIP_WELCOME, '1')
              window.location.replace('/')
            }}
            className="t-meta mt-1 h-11 w-full text-ink-2 active:opacity-60"
          >
            Erst mal umschauen
          </button>
        </footer>
      )}
    </div>
  )
}
