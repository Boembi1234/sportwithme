import { formatDateLong, formatDayMonthNumeric, formatTime } from '../domain/dates'
import { outcome, REPORT_STATS } from '../domain/reports'
import { SPORT_LABEL } from '../domain/types'
import type { MatchInfo } from '../domain/world'

export type CardFormat = 'story' | 'square'

const SIZE: Record<CardFormat, [number, number]> = { story: [1080, 1920], square: [1080, 1080] }
const INK = '#000000'
const INK_2 = '#62666D'
const INK_3 = '#A3A7AD'
const LINE = '#E6E7E9'
const ACCENT = '#E4002B'
const FAMILY = '"Archivo Variable", system-ui, sans-serif'

type Ctx = CanvasRenderingContext2D

function font(ctx: Ctx, weight: number, size: number, condensed = false) {
  ctx.font = `${weight} ${size}px ${FAMILY}`
  // Schmale Schnitte für Titel, wo der Browser es im Canvas unterstützt
  if ('fontStretch' in ctx) (ctx as Ctx & { fontStretch: string }).fontStretch = condensed ? 'semi-condensed' : 'normal'
}

function wrap(ctx: Ctx, text: string, maxWidth: number, maxLines = 2): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= maxWidth || !line) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  lines.push(line)
  if (lines.length > maxLines) {
    lines.length = maxLines
    while (ctx.measureText(`${lines[maxLines - 1]}…`).width > maxWidth) lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1)
    lines[maxLines - 1] += '…'
  }
  return lines
}

/** Text entlang eines Kreisbogens, Mitte bei `center` (Winkel im Bogenmass, 0 = oben) */
function arcText(ctx: Ctx, text: string, cx: number, cy: number, radius: number, center: number, inside: boolean) {
  const widths = [...text].map((ch) => ctx.measureText(ch).width + 2)
  const total = widths.reduce((a, b) => a + b, 0)
  let angle = center - ((inside ? -1 : 1) * total) / radius / 2
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ;[...text].forEach((ch, i) => {
    const step = widths[i] / radius
    angle += ((inside ? -1 : 1) * step) / 2
    ctx.save()
    ctx.translate(cx + Math.sin(angle) * radius, cy - Math.cos(angle) * radius)
    ctx.rotate(inside ? angle + Math.PI : angle)
    ctx.fillText(ch, 0, 0)
    ctx.restore()
    angle += ((inside ? -1 : 1) * step) / 2
  })
}

function stamp(ctx: Ctx, cx: number, cy: number, r: number, info: MatchInfo) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate((-8 * Math.PI) / 180)
  ctx.strokeStyle = ACCENT
  ctx.fillStyle = ACCENT
  ctx.lineWidth = r * 0.045
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = r * 0.022
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2)
  ctx.stroke()
  font(ctx, 600, r * 0.19)
  arcText(ctx, info.venue.name, 0, 0, r * 0.83, 0, false)
  arcText(ctx, info.venue.city, 0, 0, r * 0.83, Math.PI, true)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  font(ctx, 700, r * 0.36, true)
  ctx.fillText(formatDayMonthNumeric(info.start), 0, -r * 0.06)
  font(ctx, 600, r * 0.16)
  ctx.fillText(String(info.start.getFullYear()), 0, r * 0.26)
  ctx.restore()
}

export interface CardOptions {
  info: MatchInfo
  format: CardFormat
  /** Spiel ist vorbei: Resultat und eigene Werte statt Einladung */
  over: boolean
  /** Adresse ohne Protokoll, wie sie auf der Grafik steht */
  link: string
}

/** Zeichnet die Grafik zum Teilen. Weisser Grund, Teams gross, Stempel als Blickfang. */
export async function drawCard(canvas: HTMLCanvasElement, { info, format, over, link }: CardOptions) {
  const [W, H] = SIZE[format]
  canvas.width = W
  canvas.height = H
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px "Archivo Variable"`))).catch(() => undefined)
  const ctx = canvas.getContext('2d')!
  const story = format === 'story'
  const P = 88
  const inner = W - 2 * P

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'

  // Kopf
  ctx.fillStyle = INK
  font(ctx, 700, 44, true)
  ctx.fillText('Sportwithme', P, P + 40)

  let y = story ? 420 : 250
  const ownTeamId = info.mePlayer ? (info.mePlayer.teamIds.includes(info.away.id) && !info.mePlayer.teamIds.includes(info.home.id) ? info.away.id : info.home.id) : null
  const result = over ? info.result : null
  const ended = result && ownTeamId ? outcome(info, ownTeamId) : null
  const kicker = result
    ? ended
      ? { win: 'Sieg', loss: 'Niederlage', draw: 'Unentschieden' }[ended] + (result.note ? ` ${result.note}` : '')
      : 'Schlussresultat'
    : info.mePlayer
      ? 'Komm an mein Spiel'
      : 'Wer kommt mit?'
  ctx.fillStyle = ACCENT
  font(ctx, 700, 48)
  ctx.fillText(kicker, P, y)
  y += story ? 120 : 104

  // Teams, bei beendeten Spielen mit Resultat rechts
  const teamSize = story ? 104 : 88
  const scoreWidth = result ? 170 : 0
  for (const [team, score, other] of [
    [info.home, result?.home, result?.away],
    [info.away, result?.away, result?.home],
  ] as const) {
    // Lange Namen verkleinern statt abschneiden
    let size = teamSize
    let lines: string[] = []
    for (; size >= 56; size -= 8) {
      font(ctx, 700, size, true)
      lines = wrap(ctx, team.name, inner - scoreWidth)
      if (!lines[lines.length - 1].endsWith('…')) break
    }
    ctx.fillStyle = INK
    lines.forEach((line, i) => ctx.fillText(line, P, y + i * size * 1.08))
    if (score !== undefined && other !== undefined) {
      ctx.textAlign = 'right'
      ctx.fillStyle = score < other ? INK_3 : INK
      font(ctx, 700, teamSize, true)
      ctx.fillText(String(score), W - P, y)
      ctx.textAlign = 'left'
    }
    y += lines.length * size * 1.08 + 20 + (teamSize - size)
  }

  // Wann und wo
  y += story ? 56 : 30
  ctx.fillStyle = LINE
  ctx.fillRect(P, y - 50, inner, 3)
  y += 30
  const meta: [string, string][] = [
    [`${formatDateLong(info.start)}, ${formatTime(info.start)}`, INK],
    [`${info.venue.name}, ${info.venue.city}`, INK_2],
    [`${SPORT_LABEL[info.sport]}, ${info.league.name}`, INK_2],
  ]
  for (const [text, color] of meta) {
    font(ctx, color === INK ? 600 : 400, 44)
    ctx.fillStyle = color
    ctx.fillText(wrap(ctx, text, inner, 1)[0], P, y)
    y += 64
  }

  // Eigene Werte aus dem Spielbericht
  if (over && info.myReport && story) {
    y += 90
    const defs = REPORT_STATS[info.sport]
    defs.forEach((def, i) => {
      const x = P + (i * inner) / defs.length
      font(ctx, 400, 38)
      ctx.fillStyle = INK_2
      ctx.fillText(def.label, x, y)
      font(ctx, 700, 110, true)
      ctx.fillStyle = INK
      ctx.fillText(String(info.myReport!.stats[def.key] ?? 0), x, y + 118)
    })
  }

  // Stempel und Link
  const r = story ? 190 : 130
  stamp(ctx, W - P - r, H - P - r - (story ? 150 : 0), r, info)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  font(ctx, 400, 36)
  ctx.fillStyle = INK_2
  ctx.fillText(over ? 'Zum Spiel' : 'Alle Infos und zusagen', P, H - P - 56)
  font(ctx, 600, 40)
  ctx.fillStyle = INK
  ctx.fillText(wrap(ctx, link, inner - (story ? 0 : 2 * r + 40), 1)[0], P, H - P)
}

export function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Bild konnte nicht erzeugt werden'))), 'image/png'))
}
