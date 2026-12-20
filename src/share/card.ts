import { formatDateLong, formatDayMonthNumeric, formatTime } from '../domain/dates'
import { outcome, REPORT_STATS } from '../domain/reports'
import { placeLabel } from '../domain/place'
import { leagueName, SPORT_LABEL } from '../domain/types'
import type { MatchInfo } from '../domain/world'
import geo from '../data/geo/cantons.json'
import { color as tk } from '../design/palette'

export type CardFormat = 'story' | 'square'

const SIZE: Record<CardFormat, [number, number]> = { story: [1080, 1920], square: [1080, 1080] }
const FAMILY = '"Archivo Variable", system-ui, sans-serif'

type Ctx = CanvasRenderingContext2D

export function font(ctx: Ctx, weight: number, size: number, condensed = false) {
  ctx.font = `${weight} ${size}px ${FAMILY}`
  // Schmale Schnitte für Titel, wo der Browser es im Canvas unterstützt
  if ('fontStretch' in ctx) (ctx as Ctx & { fontStretch: string }).fontStretch = condensed ? 'semi-condensed' : 'normal'
}

export function wrap(ctx: Ctx, text: string, maxWidth: number, maxLines = 2): string[] {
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
  ctx.strokeStyle = tk('accent')
  ctx.fillStyle = tk('accent')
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
  /** Eigenes Foto vom Spiel; sonst zeigt die Grafik die Halle auf der Karte */
  photo?: string
}

/** Feed-Töne in den geltenden Farben */
const toneColors = () => ({ win: tk('win'), loss: tk('loss'), draw: tk('draw'), fan: tk('fan'), ink: tk('ink') })
type Tone = keyof ReturnType<typeof toneColors>

function hexAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Foto nicht geladen'))
    img.src = src
  })
}

/** Bild füllt die Fläche, wie `object-fit: cover` */
function cover(ctx: Ctx, img: HTMLImageElement, W: number, H: number) {
  const scale = Math.max(W / img.width, H / img.height)
  const w = img.width * scale
  const h = img.height * scale
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
}

/** Schweizer Karte wie im Feed: Kanton der Halle hell, Halle als roter Punkt */
function venueMap(ctx: Ctx, info: MatchInfo, W: number, H: number, pinY: number) {
  const { minLon, maxLat, k, factor } = geo.projection
  const px = (info.venue.lng - minLon) * k * factor
  const py = (maxLat - info.venue.lat) * factor
  const s = W / 130
  // Ausschnitt um die Halle, an den Kartenrändern begrenzt
  const vx = Math.min(Math.max(px - W / s / 2, 0), geo.width - W / s)
  const vy = Math.min(Math.max(py - pinY / s, -40), geo.height - (H * 0.55) / s)
  ctx.fillStyle = tk('surface')
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.scale(s, s)
  ctx.translate(-vx, -vy)
  ctx.lineJoin = 'round'
  for (const canton of geo.cantons) {
    const path = new Path2D(canton.d)
    ctx.fillStyle = canton.id === info.venue.canton ? '#FFFFFF' : tk('line')
    ctx.fill(path)
    ctx.strokeStyle = tk('ink-3')
    ctx.lineWidth = 0.4
    ctx.stroke(path)
  }
  ctx.fillStyle = hexAlpha(tk('ink-3'), 0.4)
  for (const d of geo.lakes) ctx.fill(new Path2D(d))
  ctx.restore()
  const x = (px - vx) * s
  const y = (py - vy) * s
  ctx.fillStyle = hexAlpha(tk('accent'), 0.2)
  ctx.beginPath()
  ctx.arc(x, y, 7 * s, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = tk('accent')
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 0.8 * s
  ctx.beginPath()
  ctx.arc(x, y, 2.6 * s, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
}

function pill(ctx: Ctx, text: string, x: number, y: number, size: number, bg: string, fg: string, align: 'left' | 'right' = 'left') {
  font(ctx, 700, size)
  const padX = size * 0.6
  const w = ctx.measureText(text).width + 2 * padX
  const h = size * 1.7
  const left = align === 'left' ? x : x - w
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(left, y, w, h, h / 2)
  ctx.fill()
  ctx.fillStyle = fg
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(text, left + padX, y + h / 2 + size * 0.04)
  ctx.textBaseline = 'alphabetic'
}

/**
 * Zeichnet die Grafik zum Teilen, im Stil der Feed-Karte: Halle auf der
 * Karte oder eigenes Foto, farbiger Schleier nach Ausgang, Teams und
 * Resultat in Weiss, Stempel und Punkte als Blickfang.
 */
export async function drawCard(canvas: HTMLCanvasElement, { info, format, over, link, photo }: CardOptions) {
  const [W, H] = SIZE[format]
  canvas.width = W
  canvas.height = H
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px "Archivo Variable"`))).catch(() => undefined)
  const ctx = canvas.getContext('2d')!
  const story = format === 'story'
  const P = 72
  const inner = W - 2 * P

  // Bild: Foto oder Karte
  const img = photo ? await loadImage(photo).catch(() => null) : null
  if (img) cover(ctx, img, W, H)
  else venueMap(ctx, info, W, H, story ? H * 0.3 : H * 0.3)

  // Ausgang bestimmt die Farbe
  const ownTeamId = info.mePlayer ? (info.mePlayer.teamIds.includes(info.away.id) && !info.mePlayer.teamIds.includes(info.home.id) ? info.away.id : info.home.id) : null
  const result = over ? info.result : null
  const ended = result && ownTeamId ? outcome(info, ownTeamId) : null
  const tone: Tone = ended ?? (ownTeamId && !over ? 'ink' : result && !ownTeamId ? 'fan' : ownTeamId ? 'draw' : 'fan')
  const color = toneColors()[tone]
  const kicker = result
    ? ended
      ? { win: 'Sieg', loss: 'Niederlage', draw: 'Unentschieden' }[ended] + (result.note ? ` ${result.note}` : '')
      : info.iCheckedIn
        ? 'Ich war dort'
        : 'Schlussresultat'
    : info.iCheckedIn
      ? 'Ich bin hier'
      : info.mePlayer
        ? 'Komm an mein Spiel'
        : 'Wer kommt mit?'

  // Schleier von unten
  const veilTop = story ? H * 0.42 : H * 0.28
  const veil = ctx.createLinearGradient(0, veilTop, 0, H)
  veil.addColorStop(0, hexAlpha(color, 0))
  veil.addColorStop(0.35, hexAlpha(color, 0.82))
  veil.addColorStop(1, hexAlpha(color, 1))
  ctx.fillStyle = veil
  ctx.fillRect(0, veilTop, W, H - veilTop)

  // Kopf: Marke links, Punkte rechts
  pill(ctx, 'Sportwithme', P, P, 38, '#FFFFFF', tk('ink'))
  const points = info.myScore?.total ?? 0
  if (points > 0) pill(ctx, `+${points}`, W - P, P, 52, tk('accent'), '#FFFFFF', 'right')

  // Wappen der beiden Teams unter der Marke, soweit vorhanden
  const crests = (await Promise.all(
    [info.home, info.away].map((t) => (t.crestUrl ? loadImage(t.crestUrl).catch(() => null) : Promise.resolve(null))),
  )).filter((img): img is HTMLImageElement => img !== null)
  crests.forEach((img, i) => {
    const size = story ? 120 : 96
    const x = P + i * (size + 24)
    const y = P + 90
    ctx.save()
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.clip()
    const scale = Math.min((size * 0.8) / img.width, (size * 0.8) / img.height)
    ctx.drawImage(img, x + (size - img.width * scale) / 2, y + (size - img.height * scale) / 2, img.width * scale, img.height * scale)
    ctx.restore()
  })

  // Stempel auf dem Bild
  const r = story ? 150 : 112
  stamp(ctx, W - P - r, story ? P + 160 + r : P + 110 + r, r, info)

  // Text von unten nach oben aufbauen: zuerst messen, dann zeichnen
  const teamSize = story ? 96 : 76
  const scoreWidth = result ? 150 : 0
  const teams = ([
    [info.home, result?.home, result?.away],
    [info.away, result?.away, result?.home],
  ] as const).map(([team, score, other]) => {
    // Zuerst einzeilig verkleinern, erst dann auf zwei Zeilen umbrechen
    let size = teamSize
    let lines: string[] = []
    for (; size >= teamSize - 32; size -= 8) {
      font(ctx, 700, size, true)
      lines = wrap(ctx, team.name, inner - scoreWidth, 1)
      if (!lines[0].endsWith('…')) break
    }
    if (lines[0].endsWith('…')) {
      size = teamSize - 16
      font(ctx, 700, size, true)
      lines = wrap(ctx, team.name, inner - scoreWidth, 2)
    }
    return { team, score, other, size, lines }
  })
  const meta = [`${formatDateLong(info.start)}, ${formatTime(info.start)}`, placeLabel(info.venue), [SPORT_LABEL[info.sport], leagueName(info.league)].filter(Boolean).join(', ')]
  const stats = over && info.myReport && story ? REPORT_STATS[info.sport] : null

  let y = H - P
  // Link ganz unten
  ctx.textAlign = 'left'
  ctx.fillStyle = '#FFFFFF'
  font(ctx, 600, 38)
  ctx.fillText(wrap(ctx, link, inner, 1)[0], P, y)
  font(ctx, 400, 32)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'
  ctx.fillText(over || info.iCheckedIn ? 'Zum Spiel' : 'Alle Infos und zusagen', P, y - 50)
  y -= 50 + (story ? 90 : 56)

  // Eigene Werte aus dem Spielbericht
  if (stats) {
    stats.forEach((def, i) => {
      const x = P + (i * inner) / stats.length
      font(ctx, 700, 96, true)
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(String(info.myReport!.stats[def.key] ?? 0), x, y)
      font(ctx, 400, 32)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'
      ctx.fillText(def.label, x, y - 104)
    })
    y -= 104 + 80
  }

  // Wann und wo
  for (const [i, text] of [...meta].reverse().entries()) {
    font(ctx, i === meta.length - 1 ? 600 : 400, 36)
    ctx.fillStyle = i === meta.length - 1 ? '#FFFFFF' : 'rgba(255, 255, 255, 0.8)'
    ctx.fillText(wrap(ctx, text, inner, 1)[0], P, y)
    y -= 50
  }
  y -= story ? 40 : 20

  // Teams mit Resultat rechts; die Verlierer etwas blasser
  for (const { score, other, size, lines } of [...teams].reverse()) {
    const lost = score !== undefined && other !== undefined && score < other
    ctx.globalAlpha = lost ? 0.75 : 1
    ctx.fillStyle = '#FFFFFF'
    const top = y - (lines.length - 1) * size * 1.04
    font(ctx, 700, size, true)
    lines.forEach((line, i) => ctx.fillText(line, P, top + i * size * 1.04))
    if (score !== undefined) {
      ctx.textAlign = 'right'
      font(ctx, 700, teamSize, true)
      ctx.fillText(String(score), W - P, top)
      ctx.textAlign = 'left'
    }
    ctx.globalAlpha = 1
    y = top - size * 1.04 - 8
  }

  // Ausgang als weisses Etikett über den Teams
  pill(ctx, kicker, P, y - 40, 36, '#FFFFFF', color === tk('ink') ? tk('ink') : color)
}

export function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Bild konnte nicht erzeugt werden'))), 'image/png'))
}
