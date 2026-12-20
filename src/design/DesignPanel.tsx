import { CaretDown, Palette as PaletteIcon, X } from '@phosphor-icons/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { contrast, DEFAULTS, describe, FINE, MAIN, parseHex, PRESETS, resolve, type Overrides, type Token } from './palette'
import { designTool, useDesignTool } from './tool'

/*
 * Das Werkzeug trägt feste Farben. Es muss lesbar bleiben, egal was gerade
 * ausprobiert wird, und gehört nicht zum Aussehen der App.
 */
const C = { bg: '#ffffff', text: '#111111', soft: '#5b6068', line: '#d5d8dd', field: '#f1f2f4', warn: '#8a4b00', warnBg: '#fff4e0' }
const panel: CSSProperties = { background: C.bg, color: C.text, borderTop: `1px solid ${C.line}`, boxShadow: '0 -4px 24px rgb(0 0 0 / 0.18)' }
const button: CSSProperties = { background: C.field, color: C.text }

/** Hex-Feld: übernimmt den Wert, sobald er gültig ist */
function HexField({ value, label, onChange }: { value: string; label: string; onChange(hex: string): void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return (
    <input
      aria-label={`${label}, Hex-Wert`}
      value={draft}
      spellCheck={false}
      autoCapitalize="off"
      onChange={(e) => {
        setDraft(e.target.value)
        const hex = parseHex(e.target.value)
        if (hex) onChange(hex)
      }}
      onBlur={() => setDraft(value)}
      style={{ background: C.field, color: C.text }}
      className="t-meta tabular h-11 w-24 shrink-0 rounded-md px-3 outline-none"
    />
  )
}

function Row({ token, label, hint, value, set, onReset }: { token: Token; label: string; hint?: string; value: string; set(hex: string): void; onReset?(): void }) {
  return (
    <div className="flex min-h-14 items-center gap-3 py-1">
      {/* Der Farbwähler des Browsers liegt unsichtbar über dem Farbpunkt */}
      <span className="relative size-11 shrink-0 rounded-full" style={{ border: `1px solid ${C.line}`, background: value }}>
        <input type="color" aria-label={label} value={value} onChange={(e) => set(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-body-strong block truncate">{label}</span>
        {hint && (
          <span className="t-meta block truncate" style={{ color: C.soft }}>
            {hint}
          </span>
        )}
        {onReset && (
          <button type="button" onClick={onReset} className="t-meta block underline" style={{ color: C.soft }}>
            wieder automatisch
          </button>
        )}
      </span>
      <HexField value={value} label={label} onChange={set} />
      <span className="sr-only">{token}</span>
    </div>
  )
}

/** Was mit den gewählten Farben schlecht lesbar wird */
function warnings(overrides: Overrides): string[] {
  const p = resolve(overrides)
  const fmt = (n: number) => n.toFixed(1).replace('.', ',')
  const check = (a: string, b: string, text: string) => (contrast(a, b) < 4.5 ? [`${text} ist schwer lesbar (Kontrast ${fmt(contrast(a, b))}, nötig sind 4,5).`] : [])
  return [
    ...check(p.paper, p.accent, 'Schrift auf dem Akzent'),
    ...check(p.ink, p.paper, 'Schrift auf dem Hintergrund'),
    ...check(p['ink-2'], p.paper, 'Zweitrangige Schrift'),
    ...check(p.ink, p.surface, 'Schrift auf Flächen'),
  ]
}

/**
 * Farben ausprobieren, während die App sichtbar bleibt: unten angedockt,
 * einklappbar. Jede Änderung gilt sofort und bleibt auf diesem Gerät.
 */
export function DesignPanel() {
  const { open, collapsed, overrides } = useDesignTool()
  const [note, setNote] = useState('')
  if (!open) return null
  const p = resolve(overrides)
  const set = (token: Token) => (hex: string) => designTool.setOverrides({ ...overrides, [token]: hex })
  const same = (a: Overrides, b: Overrides) => JSON.stringify(resolve(a)) === JSON.stringify(resolve(b))

  if (collapsed)
    return (
      <button
        type="button"
        onClick={() => designTool.collapse(false)}
        style={{ ...panel, border: `1px solid ${C.line}` }}
        className="t-meta-strong absolute bottom-24 left-3 z-[70] flex h-11 items-center gap-2 rounded-full px-4"
      >
        <PaletteIcon size={20} aria-hidden /> Farben
      </button>
    )

  const notes = warnings(overrides)
  return (
    <section aria-label="Farben ausprobieren" style={panel} className="absolute inset-x-0 bottom-0 z-[70] flex max-h-[56%] flex-col rounded-t-lg">
      <div className="flex shrink-0 items-center gap-2 px-4 pt-2">
        <h2 className="t-title flex-1">Farben</h2>
        <button type="button" onClick={() => designTool.collapse(true)} className="t-meta-strong flex h-11 items-center gap-1 rounded-full px-3" style={button}>
          <CaretDown size={18} aria-hidden /> Einklappen
        </button>
        <button type="button" aria-label="Farben schliessen" onClick={designTool.close} className="grid size-11 place-items-center rounded-full">
          <X size={24} aria-hidden />
        </button>
      </div>
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <p className="t-meta mt-1" style={{ color: C.soft }}>
          Gilt sofort für die ganze App und bleibt auf diesem Gerät. Klapp ein, um dich umzusehen.
        </p>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          {PRESETS.map((preset) => {
            const active = same(preset.values, overrides)
            const look = resolve(preset.values)
            return (
              <button
                key={preset.name}
                type="button"
                aria-pressed={active}
                onClick={() => designTool.setOverrides(preset.values)}
                style={{ border: `2px solid ${active ? C.text : C.line}`, background: C.bg, color: C.text }}
                className="t-meta-strong flex h-11 shrink-0 items-center gap-2 rounded-full pl-2 pr-4"
              >
                <span aria-hidden className="flex overflow-hidden rounded-full" style={{ border: `1px solid ${C.line}` }}>
                  {[look.ink, look.accent, look.paper].map((c, i) => (
                    <span key={i} className="h-6 w-3" style={{ background: c }} />
                  ))}
                </span>
                {preset.name}
              </button>
            )
          })}
        </div>

        <div className="mt-2">
          {MAIN.map(({ token, label, hint }) => (
            <Row key={token} token={token} label={label} hint={hint} value={p[token]} set={set(token)} />
          ))}
        </div>

        {notes.map((text) => (
          <p key={text} role="status" className="t-meta mt-2 rounded-md p-3" style={{ background: C.warnBg, color: C.warn }}>
            {text}
          </p>
        ))}

        <details className="mt-2">
          <summary className="t-meta-strong flex h-11 cursor-pointer items-center">Feinheiten</summary>
          <p className="t-meta" style={{ color: C.soft }}>
            Diese Farben folgen den Hauptfarben. Setzt du eine selbst, bleibt sie stehen.
          </p>
          {FINE.map(({ token, label }) => (
            <Row
              key={token}
              token={token}
              label={label}
              value={p[token]}
              set={set(token)}
              onReset={
                token in overrides
                  ? () => {
                      const { [token]: _removed, ...rest } = overrides
                      designTool.setOverrides(rest)
                    }
                  : undefined
              }
            />
          ))}
        </details>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={same({}, overrides)}
            onClick={() => {
              designTool.setOverrides({})
              setNote('')
            }}
            className="t-body-strong h-12 flex-1 rounded-md disabled:opacity-40"
            style={button}
          >
            Zurücksetzen
          </button>
          <button
            type="button"
            onClick={async () => {
              const text = describe(overrides)
              try {
                await navigator.clipboard.writeText(text)
                setNote('Kopiert. Schick mir den Text, dann werden die Farben zur Vorgabe für alle.')
              } catch {
                setNote(text)
              }
            }}
            className="t-body-strong h-12 flex-1 rounded-md"
            style={{ background: C.text, color: C.bg }}
          >
            Werte kopieren
          </button>
        </div>
        {note && (
          <p role="status" className="t-meta mt-2 break-words" style={{ color: C.soft }}>
            {note}
          </p>
        )}
        <p className="t-meta mt-3" style={{ color: C.soft }}>
          Karte und Vereinsfarben der Teams bleiben, wie sie sind. Vorgaben: Akzent {DEFAULTS.accent}, Dunkel {DEFAULTS.ink}.
        </p>
      </div>
    </section>
  )
}
