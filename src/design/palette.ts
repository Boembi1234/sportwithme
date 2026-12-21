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

export type Palette = Record<Token, string>
export type Overrides = Partial<Palette>

export const DEFAULTS: Palette = {
  accent: '#e4002b',
  ink: '#000000',
  paper: '#ffffff',
  surface: '#f3f4f5',
  fan: '#d4246f',
  'accent-pressed': '#bc0023',
  'accent-tint': '#fdebee',
  'ink-2': '#62666d',
  'ink-3': '#a3a7ad',
  line: '#e6e7e9',
  'line-strong': '#8c9096',
  win: '#0e9f4f',
  'win-text': '#0a7f3f',
  loss: '#3a3d42',
  draw: '#62666d',
}

/** Die fünf Farben, die das Aussehen bestimmen */
export const MAIN: { token: Token; label: string; hint: string }[] = [
  { token: 'accent', label: 'Akzent', hint: 'Hauptknopf, Plus, Markierungen' },
  { token: 'ink', label: 'Dunkel', hint: 'Schrift, Spielerkarte, schwarze Knöpfe' },
  { token: 'paper', label: 'Hintergrund', hint: 'Seiten und Sheets' },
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
  { name: 'Original', values: {} },
  { name: 'Marine', values: { ink: '#0f1b3d' } },
  { name: 'Kohle', values: { ink: '#1f2328', accent: '#f0441e' } },
  { name: 'Blau', values: { ink: '#0b0b0f', accent: '#1f5bff', fan: '#e4002b' } },
  { name: 'Tanne', values: { ink: '#10231a', accent: '#e4002b', paper: '#fbfaf6' } },
  // Palette aus einer Vorlage: Waldgrün, Salbei, Messing, Gold
  { name: 'Wald', values: { ink: '#0c3b2e', accent: '#6d9773', fan: '#bb8a52' } },
  { name: 'Wald Gold', values: { ink: '#0c3b2e', accent: '#bb8a52', fan: '#6d9773', 'accent-tint': '#fff4d6' } },
  { name: 'Nacht', values: { paper: '#0e0f11', ink: '#ffffff', surface: '#1b1d21', accent: '#ff3355', fan: '#ff5c9a', 'win-text': '#3ecf7c' } },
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
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', current.paper)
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
  if (changed.length === 0) return 'Farben: Original, nichts geändert.'
  return `Farben: ${changed.map(({ token, label }) => `${label} (${token}) ${p[token]}`).join(', ')}`
}
