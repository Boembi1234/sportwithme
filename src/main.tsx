import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { account, dataSource, initDataSource } from './data'
import { reserveSpaceForHostBadge } from './hostBadge'
import { loadPublicMatch, type PublicMatch } from './public/load'
import { INVITE_KEY, InvitePage, inviteCodeFromPath, loadInvite, TEAM_INVITE_KEY, TeamInvitePage, teamCodeFromPath, type InvitePreview } from './public/InvitePage'
import type { TeamPreview } from './data/source'
import { PublicMatchPage } from './public/PublicMatchPage'
import './index.css'

reserveSpaceForHostBadge()

// Erst klären, ob jemand angemeldet ist: Davon hängt ab, woher die Daten kommen
await initDataSource()

// Geteilter Spiel-Link ohne Konto: eigene Seite statt Demo. Demo-Spiele gibt
// es in der Datenbank nicht; die öffnen weiterhin die Demo.
const sharedId = !account ? /^\/spiel\/([^/]+)\/?$/.exec(window.location.pathname)?.[1] : undefined
const shared: PublicMatch | null = sharedId ? await loadPublicMatch(decodeURIComponent(sharedId)).catch(() => null) : null

// Einladungslink /i/<code>: ohne Konto eine eigene Seite statt der Demo.
// Mit Konto wird die Einladung gleich eingelöst, auch nach dem Anmelden.
const inviteCode = inviteCodeFromPath()
const isFriendPath = window.location.pathname.startsWith('/freund/')
let invite: InvitePreview | null = null
if (!account && inviteCode) invite = await loadInvite(inviteCode).catch(() => null)
if (account && dataSource.acceptInvite) {
  const code = (!isFriendPath && inviteCode) || localStorage.getItem(INVITE_KEY)
  if (code) {
    await dataSource.acceptInvite(code).catch(() => null)
    localStorage.removeItem(INVITE_KEY)
    if (!isFriendPath && inviteCode) window.history.replaceState(null, '', '/#/crew')
  }
}

// Team-Link /t/<code>: ohne Konto eine eigene Seite, mit Konto gleich beitreten
const teamCode = teamCodeFromPath()
let teamInvite: TeamPreview | null = null
if (teamCode && !account) {
  teamInvite = (await dataSource.teamPreview?.(teamCode.code).catch(() => null)) ?? null
  // Demo ohne Datenbank: das Team in der App zeigen
  if (!teamInvite) window.history.replaceState(null, '', `/team/${encodeURIComponent(teamCode.code)}`)
}
if (account) {
  const stored = localStorage.getItem(TEAM_INVITE_KEY)
  const pending: { code: string; spot?: string } | null = teamCode ?? (stored ? JSON.parse(stored) : null)
  if (pending) {
    const teamId = await dataSource.joinTeam(pending.code, pending.spot).catch(() => null)
    localStorage.removeItem(TEAM_INVITE_KEY)
    window.history.replaceState(null, '', teamId ? '/#/team' : '/#/crew')
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {shared ? (
      <PublicMatchPage match={shared} />
    ) : invite ? (
      <InvitePage invite={invite} />
    ) : teamInvite && teamCode ? (
      <TeamInvitePage preview={teamInvite} code={teamCode.code} spot={teamCode.spot} />
    ) : (
      <App />
    )}
  </StrictMode>,
)
