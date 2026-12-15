import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { reserveSpaceForHostBadge } from './hostBadge'
import './index.css'

reserveSpaceForHostBadge()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
