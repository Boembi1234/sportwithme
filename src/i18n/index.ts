import de from './de.json'

/**
 * Übersetzungsschicht: Texte stehen unter Schlüsseln in einer Datei je
 * Sprache. Vorläufig gibt es nur Deutsch; weitere Sprachen kommen als
 * eigene JSON-Datei dazu. Die Sprache stammt aus profiles.lang.
 */
export type Lang = 'de'
type Dict = Record<string, string>

const DICTS: Record<Lang, Dict> = { de }
let current: Lang = 'de'

export function setLang(lang: string | null | undefined) {
  current = lang && lang in DICTS ? (lang as Lang) : 'de'
  document.documentElement.lang = current
}

export function lang(): Lang {
  return current
}

/** Text zu einem Schlüssel; {name} wird ersetzt. Fehlt er, steht der Schlüssel da, damit es auffällt */
export function t(key: keyof typeof de | string, vars?: Record<string, string | number>): string {
  const text = DICTS[current][key] ?? DICTS.de[key] ?? key
  return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : text
}
