/**
 * Die App auf dem Startbildschirm bleibt oft tagelang offen und startet aus
 * dem Zwischenspeicher. Ohne diese Prüfung läuft eine alte Version weiter,
 * die nicht mehr zur Datenbank passt. Beim Zurückkehren sieht sie deshalb
 * nach, und sobald der Service Worker eine neue Version übernommen hat, lädt
 * sie sich neu, aber nie, während jemand etwas ausfüllt.
 */
const PAUSE_MS = 60_000

function busy(): boolean {
  if (document.querySelector('[role=dialog]')) return true
  return [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].some((el) => el === document.activeElement || (el.type !== 'checkbox' && el.type !== 'radio' && el.value !== ''))
}

export function watchForUpdates() {
  if (!('serviceWorker' in navigator)) return
  const worker = navigator.serviceWorker
  // Beim allerersten Besuch übernimmt der Service Worker auch, aber dann ist nichts alt
  let running = worker.controller !== null
  let checked = Date.now()

  const reload = () => {
    if (busy()) window.setTimeout(reload, 2_000)
    else window.location.reload()
  }
  worker.addEventListener('controllerchange', () => {
    if (running) reload()
    running = true
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - checked < PAUSE_MS) return
    checked = Date.now()
    // Ohne Verbindung beim nächsten Mal
    void worker.getRegistration().then((r) => r?.update()).catch(() => undefined)
  })
}
