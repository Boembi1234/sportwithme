import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { account, dataSource, initDataSource } from './data'
import { reserveSpaceForHostBadge } from './hostBadge'
import { loadPublicMatch, type PublicMatch } from './public/load'
import { INVITE_KEY, InvitePage, inviteCodeFromPath, loadInvite, type InvitePreview } from './public/InvitePage'
import { PublicMatchPage } from './public/PublicMatchPage'
import { Welcome } from './screens/Welcome'
import './index.css'
import { initDesign } from './design/tool'

reserveSpaceForHostBadge()
// Ausprobierte Farben gelten ab dem ersten Bild, auch auf geteilten Seiten
initDesign()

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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {shared ? (
      <PublicMatchPage match={shared} />
    ) : invite ? (
      <InvitePage invite={invite} />
    ) : account ? (
      <App />
    ) : (
      // Ohne Konto gibt es keine Demo mehr, nur Anmelden oder Konto erstellen
      <Welcome />
    )}
  </StrictMode>,
)
