/** Verkleinerung der eingeklappten Marke und wie weit sie unten übersteht */
const SCALE = 0.62
const SINK = 8
/** Höher als das ist die Marke aufgeklappt und darf die App überdecken */
const COLLAPSED_MAX = 72

/**
 * Netlify blendet im Gratis-Tarif unten rechts eine Marke ein. Ausblenden
 * gehört nicht zum Plan, darum bleibt sie sichtbar. Eingeklappt wird sie
 * aber kleiner und sitzt tiefer (Regel in index.css), und die App macht ihr
 * unten einen schmalen Streifen frei, damit sie nicht über der Tab-Leiste
 * liegt. Aufgeklappt zeigt sie sich in voller Grösse über der App. Ohne
 * Marke (lokal, anderer Host, bezahlter Tarif) passiert nichts.
 */
export function reserveSpaceForHostBadge() {
  const root = document.documentElement
  const follow = () => {
    const frame = document.getElementById('nl-badge-frame')
    if (!frame) return false
    const apply = () => {
      // offsetHeight ist die Höhe ohne die Verkleinerung
      const height = frame.offsetHeight
      const collapsed = height > 0 && height <= COLLAPSED_MAX
      root.classList.toggle('host-badge-small', collapsed)
      const inset = collapsed ? Math.max(0, Math.ceil(height * SCALE) - SINK) : 0
      if (collapsed || height === 0) root.style.setProperty('--host-badge-inset', `${inset}px`)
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
