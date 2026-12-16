import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { account, initDataSource } from './data'
import { reserveSpaceForHostBadge } from './hostBadge'
import { loadPublicMatch, type PublicMatch } from './public/load'
import { PublicMatchPage } from './public/PublicMatchPage'
import './index.css'

reserveSpaceForHostBadge()

// Erst klären, ob jemand angemeldet ist: Davon hängt ab, woher die Daten kommen
await initDataSource()

// Geteilter Spiel-Link ohne Konto: eigene Seite statt Demo. Demo-Spiele gibt
// es in der Datenbank nicht; die öffnen weiterhin die Demo.
const sharedId = !account ? /^\/spiel\/([^/]+)\/?$/.exec(window.location.pathname)?.[1] : undefined
const shared: PublicMatch | null = sharedId ? await loadPublicMatch(decodeURIComponent(sharedId)).catch(() => null) : null

createRoot(document.getElementById('root')!).render(<StrictMode>{shared ? <PublicMatchPage match={shared} /> : <App />}</StrictMode>)
