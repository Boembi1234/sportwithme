import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { account, dataSource, initDataSource } from './data'
import { reserveSpaceForHostBadge } from './hostBadge'
import { loadPublicMatch, type PublicMatch } from './public/load'
import { INVITE_KEY, InvitePage, inviteCodeFromPath, loadInvite, type InvitePreview } from './public/InvitePage'
import { LegalPage, legalDocFromPath } from './public/LegalPage'
import { PublicMatchPage } from './public/PublicMatchPage'
import { Welcome } from './screens/Welcome'
import { Crash } from './ui/Crash'
import { showToast } from './ui/Feedback'
import './index.css'
import { initDesign } from './design/tool'
import { watchForUpdates } from './update'

reserveSpaceForHostBadge()
watchForUpdates()
// Ausprobierte Farben gelten ab dem ersten Bild, auch auf geteilten Seiten
initDesign()

// Datenschutz, Regeln und Kontakt sind für alle gleich
const legal = legalDocFromPath()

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
let inviteProblem = ''
const INVITE_GONE = 'Dieser Einladungslink gilt nicht mehr. Frag nach einem neuen.'
if (!account && inviteCode && !isFriendPath) {
  try {
    invite = await loadInvite(inviteCode)
    if (!invite) inviteProblem = INVITE_GONE
  } catch {
    inviteProblem = 'Die Einladung liess sich nicht laden. Prüfe die Verbindung und öffne den Link nochmals.'
  }
}
if (account && dataSource.acceptInvite) {
  const code = (!isFriendPath && inviteCode) || localStorage.getItem(INVITE_KEY)
  if (code) {
    try {
      const friendId = await dataSource.acceptInvite(code)
      localStorage.removeItem(INVITE_KEY)
      if (friendId !== account.id) {
        const friend = await dataSource.getProfile?.(friendId).catch(() => null)
        showToast(friend ? `Du und ${friend.name.split(' ')[0]} seid jetzt befreundet.` : 'Ihr seid jetzt befreundet.')
      }
    } catch (error) {
      if (/ungültig|nicht möglich/.test((error as Error).message)) {
        localStorage.removeItem(INVITE_KEY)
        showToast(INVITE_GONE)
      } else {
        // Ohne Verbindung bleibt die Einladung offen und wird beim nächsten Start eingelöst
        localStorage.setItem(INVITE_KEY, code)
        showToast('Die Einladung liess sich nicht einlösen. Wir versuchen es beim nächsten Start nochmals.')
      }
    }
    if (!isFriendPath && inviteCode) window.history.replaceState(null, '', '/#/crew')
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
      {legal ? (
        <LegalPage doc={legal} />
      ) : shared ? (
        <PublicMatchPage match={shared} />
      ) : invite ? (
        <InvitePage invite={invite} />
      ) : account ? (
        <App />
      ) : (
        // Ohne Konto gibt es keine Demo mehr, nur Anmelden oder Konto erstellen
        <Welcome notice={inviteProblem} />
      )}
    </Crash>
  </StrictMode>,
)
