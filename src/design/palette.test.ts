import { readFileSync } from 'node:fs'
import { describe as group, expect, it } from 'vitest'
import { contrast, DEFAULTS, describe, mix, parseHex, resolve, type Token } from './palette'

group('Farben', () => {
  it('hat dieselben Vorgaben wie das Stylesheet', () => {
    const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8')
    for (const token of Object.keys(DEFAULTS) as Token[]) {
      const found = new RegExp(`--color-${token}:\\s*(#[0-9a-fA-F]{6});`).exec(css)?.[1]?.toLowerCase()
      expect(found, token).toBe(DEFAULTS[token])
    }
  })

  it('lässt ohne Änderung alles bei den Vorgaben', () => {
    expect(resolve({})).toEqual(DEFAULTS)
  })

  it('zieht die Feinheiten einer geänderten Hauptfarbe nach', () => {
    const p = resolve({ accent: '#1f5bff' })
    expect(p['accent-pressed']).toBe(mix('#1f5bff', '#000000', 0.82))
    expect(p['accent-tint']).toBe(mix('#1f5bff', '#ffffff', 0.08))
    // Was nicht vom Akzent abhängt, bleibt
    expect(p['ink-2']).toBe(DEFAULTS['ink-2'])
  })

  it('lässt eine selbst gesetzte Feinheit stehen', () => {
    expect(resolve({ accent: '#1f5bff', 'accent-pressed': '#111111' })['accent-pressed']).toBe('#111111')
  })

  it('liest Hex-Werte in mehreren Schreibweisen', () => {
    expect(parseHex('E4002B')).toBe('#e4002b')
    expect(parseHex(' #e02 ')).toBe('#ee0022')
    expect(parseHex('rot')).toBeNull()
  })

  it('rechnet den Kontrast', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
    expect(contrast(DEFAULTS.paper, DEFAULTS.accent)).toBeGreaterThan(4.5)
  })

  it('beschreibt nur, was abweicht', () => {
    expect(describe({})).toBe('Farben: Original, nichts geändert.')
    expect(describe({ ink: '#0f1b3d' })).toContain('Dunkel (ink) #0f1b3d')
  })
})
