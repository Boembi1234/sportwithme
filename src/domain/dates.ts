const DAY_MS = 24 * 60 * 60 * 1000

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes())
}

/** Montag der Woche, in der `d` liegt */
export function startOfWeek(d: Date): Date {
  const day = (d.getDay() + 6) % 7
  return addDays(startOfDay(d), -day)
}

/** Schlüssel für einen Kalendertag in Ortszeit, z. B. "2026-12-19" */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function diffDays(a: Date, b: Date): number {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / DAY_MS)
}

const weekdayShort = new Intl.DateTimeFormat('de-CH', { weekday: 'short' })
const weekdayLong = new Intl.DateTimeFormat('de-CH', { weekday: 'long' })
const dayMonthLong = new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'long' })
const time = new Intl.DateTimeFormat('de-CH', { hour: '2-digit', minute: '2-digit' })

/** "Mo", "Di", … */
export function formatWeekdayShort(d: Date): string {
  return weekdayShort.format(d).replace('.', '')
}

export function formatWeekdayLong(d: Date): string {
  return weekdayLong.format(d)
}

/** "18:00" */
export function formatTime(d: Date): string {
  return time.format(d)
}

/** "Heute, 15. Dezember" / "Morgen, …" / "Samstag, 19. Dezember" */
export function formatDayHeading(d: Date, today: Date): string {
  const diff = diffDays(d, today)
  const lead = diff === 0 ? 'Heute' : diff === 1 ? 'Morgen' : formatWeekdayLong(d)
  return `${lead}, ${dayMonthLong.format(d)}`
}

const dayMonthShort = new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'short' })

/** "Sa, 19. Dez." */
export function formatDateShort(d: Date): string {
  return `${formatWeekdayShort(d)}, ${dayMonthShort.format(d)}`
}

/** "Samstag, 19. Dezember" */
export function formatDateLong(d: Date): string {
  return `${formatWeekdayLong(d)}, ${dayMonthLong.format(d)}`
}

/** "19.12." */
export function formatDayMonthNumeric(d: Date): string {
  return `${d.getDate()}.${d.getMonth() + 1}.`
}
