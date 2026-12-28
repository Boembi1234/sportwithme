/* Teil des Service Workers (vite.config.ts, importScripts): Mitteilungen zeigen und beim Antippen die richtige Stelle öffnen. */
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data.json()
  } catch {
    // Ohne lesbaren Inhalt zeigt der Browser sonst einen eigenen Text
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Sportwithme', {
      body: data.body || 'Es gibt etwas Neues.',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      lang: 'de-CH',
      tag: data.tag || undefined,
      // Eine neue Mitteilung zum selben Thema ersetzt die alte und meldet sich nochmals
      renotify: Boolean(data.tag),
      data: { url: data.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  // Nur eigene Seiten, egal was in der Mitteilung steht
  const target = new URL(event.notification.data?.url || '/', self.location.origin)
  const url = target.origin === self.location.origin ? target.pathname : '/'
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of windows) {
        try {
          await client.focus()
          client.postMessage({ type: 'open', url })
          return
        } catch {
          // Fenster lässt sich nicht nach vorne holen: neu öffnen
        }
      }
      await self.clients.openWindow(url)
    })(),
  )
})
