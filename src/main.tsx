import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initDataSource } from './data'
import { reserveSpaceForHostBadge } from './hostBadge'
import './index.css'

reserveSpaceForHostBadge()

// Erst klären, ob jemand angemeldet ist: Davon hängt ab, woher die Daten kommen
await initDataSource()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
