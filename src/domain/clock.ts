/**
 * Aktuelle Zeit der App. Für Demos und Tests lässt sie sich über die URL
 * festlegen: `?now=2026-12-19T17:45`.
 */
function readOverride(): Date | null {
  if (typeof window === 'undefined') return null
  const raw = new URLSearchParams(window.location.search).get('now')
  if (!raw) return null
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const override = readOverride()
const offset = override ? override.getTime() - Date.now() : 0

export function now(): Date {
  return new Date(Date.now() + offset)
}
