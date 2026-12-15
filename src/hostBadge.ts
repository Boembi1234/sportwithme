/**
 * Netlify blendet im Gratis-Tarif unten rechts eine Marke ein. Sie läge über
 * der Tab-Leiste und über «Einchecken» und finge die Tipps ab. Die App macht
 * ihr darum unten Platz. Ohne Marke (lokal, anderer Host, bezahlter Tarif)
 * passiert nichts.
 */
export function reserveSpaceForHostBadge() {
  const apply = () => {
    const frame = document.getElementById('nl-badge-frame')
    if (!frame) return false
    const height = Math.round(frame.getBoundingClientRect().height)
    document.documentElement.style.setProperty('--host-badge-inset', `${height}px`)
    return true
  }
  if (apply()) return
  const observer = new MutationObserver(() => {
    if (apply()) observer.disconnect()
  })
  observer.observe(document.body, { childList: true })
  window.setTimeout(() => observer.disconnect(), 15000)
}
