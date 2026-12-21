/**
 * Die Farben der App an einer Stelle. Die Vorgaben stehen in `index.css`
 * (@theme) und hier; ein Test hält beide gleich. Wer Farben ausprobiert,
 * überschreibt einzelne Werte: Sie liegen im Gerät und werden beim Start als
 * CSS-Variablen gesetzt. So folgt die ganze App, ohne dass ein Screen
 * angefasst wird.
 */
export type Token =
  | 'accent'
  | 'ink'
  | 'paper'
  | 'surface'
  | 'fan'
  | 'accent-pressed'
  | 'accent-tint'
  | 'ink-2'
  | 'ink-3'
  | 'line'
  | 'line-strong'
  | 'win'
  | 'win-text'
  | 'loss'
  | 'draw'
  | 'ground'
  | 'fan-text'
  | 'gold'

export type Palette = Record<Token, string>
export type Overrides = Partial<Palette>

export const DEFAULTS: Palette = {
  accent: '#0c3b2e',
  ink: '#0c3b2e',
  paper: '#ffffff',
  surface: '#edf1ec',
  fan: '#bb8a52',
  'accent-pressed': '#082a21',
  'accent-tint': '#e6eee6',
  'ink-2': '#566d64',
  'ink-3': '#9aaaa3',
  line: '#e1e7e1',
  'line-strong': '#869890',
  win: '#6d9773',
  'win-text': '#3d6b47',
  loss: '#33524a',
  draw: '#566d64',
  ground: '#f3f5f1',
  'fan-text': '#8a5f2b',
  gold: '#c99a5e',
}

/** Die fünf Farben, die das Aussehen bestimmen */
export const MAIN: { token: Token; label: string; hint: string }[] = [
  { token: 'accent', label: 'Akzent', hint: 'Hauptknopf, Plus, Markierungen' },
  { token: 'ink', label: 'Dunkel', hint: 'Schrift, Spielerkarte, schwarze Knöpfe' },
  { token: 'paper', label: 'Karten', hint: 'Karten und Sheets' },
  { token: 'surface', label: 'Fläche', hint: 'Felder, graue Knöpfe, Hinweise' },
  { token: 'fan', label: 'Fan', hint: 'Zuschauen, Stempel, Zusagen' },
]

/** Alles Weitere; folgt den Hauptfarben, bis jemand es selbst setzt */
export const FINE: { token: Token; label: string }[] = [
  { token: 'accent-pressed', label: 'Akzent gedrückt' },
  { token: 'accent-tint', label: 'Akzent hell' },
  { token: 'ink-2', label: 'Schrift zweitrangig' },
  { token: 'ink-3', label: 'Schrift blass' },
  { token: 'line', label: 'Trennlinie' },
  { token: 'line-strong', label: 'Rand von Chips' },
  { token: 'win', label: 'Sieg' },
  { token: 'win-text', label: 'Sieg als Schrift' },
  { token: 'loss', label: 'Niederlage' },
  { token: 'draw', label: 'Unentschieden' },
  { token: 'ground', label: 'Seitengrund' },
  { token: 'fan-text', label: 'Fan als Schrift' },
  { token: 'gold', label: 'Zähler und Serien' },
]

const HEX = /^#[0-9a-f]{6}$/

/** «#E4002B», «e4002b» oder «#e02» als sechsstelliger Hex-Wert, sonst null */
export function parseHex(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/^#?/, '#')
  if (HEX.test(t)) return t
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t)
  return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : null
}

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
}

/** Mischt zwei Farben; `share` ist der Anteil der ersten */
export function mix(a: string, b: string, share: number): string {
  const [x, y] = [rgb(a), rgb(b)]
  return `#${x.map((v, i) => Math.round(v * share + y[i] * (1 - share)).toString(16).padStart(2, '0')).join('')}`
}

/** Kontrast zweier Farben nach WCAG, 1 bis 21 */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = rgb(hex).map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * Wovon eine Feinheit abhängt und wie sie sich daraus ergibt. Die Anteile
 * treffen die Vorgaben auf Schwarz und Weiss ungefähr.
 */
const DERIVED: Partial<Record<Token, { from: Token[]; make(p: Palette): string }>> = {
  'accent-pressed': { from: ['accent'], make: (p) => mix(p.accent, '#000000', 0.82) },
  'accent-tint': { from: ['accent', 'paper'], make: (p) => mix(p.accent, p.paper, 0.08) },
  surface: { from: ['ink', 'paper'], make: (p) => mix(p.ink, p.paper, 0.05) },
  line: { from: ['ink', 'paper'], make: (p) => mix(p.ink, p.paper, 0.1) },
  'ink-3': { from: ['ink', 'paper'], make: (p) => mix(p.ink, p.paper, 0.36) },
  'line-strong': { from: ['ink', 'paper'], make: (p) => mix(p.ink, p.paper, 0.45) },
  'ink-2': { from: ['ink', 'paper'], make: (p) => mix(p.ink, p.paper, 0.62) },
  draw: { from: ['ink', 'paper'], make: (p) => mix(p.ink, p.paper, 0.62) },
  loss: { from: ['ink', 'paper'], make: (p) => mix(p.ink, p.paper, 0.78) },
  ground: { from: ['ink', 'paper'], make: (p) => mix(p.ink, p.paper, 0.04) },
  'fan-text': { from: ['fan'], make: (p) => mix(p.fan, '#000000', 0.74) },
}

/**
 * Die geltenden Farben: selbst gesetzte Werte zuerst. Eine Feinheit, die
 * niemand gesetzt hat, folgt ihrer Hauptfarbe, sobald diese geändert wurde;
 * sonst gilt die Vorgabe.
 */
export function resolve(overrides: Overrides): Palette {
  const p: Palette = { ...DEFAULTS, ...overrides }
  for (const [token, rule] of Object.entries(DERIVED) as [Token, NonNullable<(typeof DERIVED)[Token]>][]) {
    if (token in overrides) continue
    if (rule.from.some((dep) => dep in overrides)) p[token] = rule.make(p)
  }
  return p
}

/** Fertige Zusammenstellungen zum Vergleichen */
export const PRESETS: { name: string; values: Overrides }[] = [
  // Vorgabe: Waldgrün, Salbei, Bronze, Gelb
  { name: 'Wald', values: {} },
  { name: 'Wald hell', values: { accent: '#6d9773' } },
  { name: 'Bronze', values: { accent: '#8a5f2b', fan: '#6d9773', 'fan-text': '#3d6b47' } },
  { name: 'Stempelrot', values: { ink: '#000000', accent: '#e4002b', fan: '#d4246f', win: '#0e9f4f', 'win-text': '#0a7f3f', 'accent-tint': '#fdebee' } },
  { name: 'Marine', values: { ink: '#0f1b3d', accent: '#0f1b3d' } },
  { name: 'Nacht', values: { paper: '#1b1d21', ground: '#0e0f11', ink: '#ffffff', surface: '#26292e', accent: '#6d9773', 'win-text': '#9cc7a2', 'fan-text': '#d9ad7a' } },
]

const KEY = 'sportwithme:farben'

export function readOverrides(): Overrides {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>
    const clean: Overrides = {}
    for (const token of Object.keys(DEFAULTS) as Token[]) {
      const value = typeof raw[token] === 'string' ? parseHex(raw[token] as string) : null
      if (value) clean[token] = value
    }
    return clean
  } catch {
    return {}
  }
}

let current: Palette = { ...DEFAULTS }

/** Geltende Farbe eines Tokens, z. B. für Bilder auf dem Canvas */
export function color(token: Token): string {
  return current[token]
}

/** Setzt die Farben als CSS-Variablen; ohne Abweichung bleiben die Vorgaben aus dem Stylesheet */
export function applyPalette(overrides: Overrides) {
  current = resolve(overrides)
  if (typeof document === 'undefined') return
  const root = document.documentElement
  for (const token of Object.keys(DEFAULTS) as Token[]) {
    if (current[token] === DEFAULTS[token]) root.style.removeProperty(`--color-${token}`)
    else root.style.setProperty(`--color-${token}`, current[token])
  }
  // Die Leiste des Browsers trägt die Farbe des Hintergrunds
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', current.ground)
}

export function saveOverrides(overrides: Overrides) {
  if (Object.keys(overrides).length) localStorage.setItem(KEY, JSON.stringify(overrides))
  else localStorage.removeItem(KEY)
  applyPalette(overrides)
}

/** Die abweichenden Werte als Text zum Weitergeben, z. B. «Akzent #1f5bff, Dunkel #0b0b0f» */
export function describe(overrides: Overrides): string {
  const p = resolve(overrides)
  const changed = [...MAIN, ...FINE].filter(({ token }) => p[token] !== DEFAULTS[token])
  if (changed.length === 0) return 'Farben: Vorgabe, nichts geändert.'
  return `Farben: ${changed.map(({ token, label }) => `${label} (${token}) ${p[token]}`).join(', ')}`
}
