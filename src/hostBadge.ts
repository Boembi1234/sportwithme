/** Höhe der eingeklappten Marke; aufgeklappt darf sie die App überdecken */
const MAX_INSET = 64

/**
 * Netlify blendet im Gratis-Tarif unten rechts eine Marke ein. Sie läge über
 * der Tab-Leiste und über «Einchecken» und finge die Tipps ab. Die App macht
 * ihr darum unten Platz. Ohne Marke (lokal, anderer Host, bezahlter Tarif)
 * passiert nichts.
 */
export function reserveSpaceForHostBadge() {
  const follow = () => {
    const frame = document.getElementById('nl-badge-frame')
    if (!frame) return false
    const apply = () => {
      const height = Math.min(Math.round(frame.getBoundingClientRect().height), MAX_INSET)
      document.documentElement.style.setProperty('--host-badge-inset', `${height}px`)
    }
    apply()
    new ResizeObserver(apply).observe(frame)
    return true
  }
  if (follow()) return
  const observer = new MutationObserver(() => {
    if (follow()) observer.disconnect()
  })
  observer.observe(document.body, { childList: true })
  window.setTimeout(() => observer.disconnect(), 15000)
}
