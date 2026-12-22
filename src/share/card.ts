import { formatDateLong, formatTime } from '../domain/dates'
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

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Foto nicht geladen'))
    img.src = src
  })
}

/** Bild füllt die Fläche, wie `object-fit: cover` */
export function cover(ctx: Ctx, img: HTMLImageElement, W: number, H: number) {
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
    ctx.fillStyle = canton.id === info.venue.canton && !info.venue.approx ? '#FFFFFF' : tk('line')
    ctx.fill(path)
    ctx.strokeStyle = tk('ink-3')
    ctx.lineWidth = 0.4
    ctx.stroke(path)
  }
  ctx.fillStyle = hexAlpha(tk('ink-3'), 0.4)
  for (const d of geo.lakes) ctx.fill(new Path2D(d))
  ctx.restore()
  // Ohne Standort kein Punkt am falschen Ort
  if (info.venue.approx) return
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

export function pill(ctx: Ctx, text: string, x: number, y: number, size: number, bg: string, fg: string, align: 'left' | 'right' = 'left') {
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

/** Knet-Szene der Sportart als Hintergrund, Aktion in der oberen Hälfte */
export const sceneUrl = (sport: string) => `/share/${sport}.webp`

/** Bild füllt die Fläche und bleibt oben bündig, damit die Aktion sichtbar bleibt */
export function coverTop(ctx: Ctx, img: HTMLImageElement, W: number, H: number) {
  const scale = Math.max(W / img.width, H / img.height)
  const w = img.width * scale
  ctx.drawImage(img, (W - w) / 2, 0, w, img.height * scale)
}

/**
 * Zeichnet die Grafik zum Teilen: Knet-Szene der Sportart (oder eigenes
 * Foto), darauf eine weisse Karte mit Spiel und Ausgang, unten ein Band,
 * das Zuschauern sagt, wo sie das für ihre eigenen Freunde finden.
 */
export async function drawCard(canvas: HTMLCanvasElement, { info, format, over, link, photo }: CardOptions) {
  const [W, H] = SIZE[format]
  canvas.width = W
  canvas.height = H
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px "Archivo Variable"`))).catch(() => undefined)
  const ctx = canvas.getContext('2d')!
  const story = format === 'story'
  const P = story ? 64 : 56

  // Hintergrund: eigenes Foto, sonst Knet-Szene, sonst Karte mit der Halle
  const img = (photo ? await loadImage(photo).catch(() => null) : null) ?? (await loadImage(sceneUrl(info.sport)).catch(() => null))
  if (img) (photo ? cover : coverTop)(ctx, img, W, H)
  else venueMap(ctx, info, W, H, H * 0.3)

  // Ausgang bestimmt die Farbe des Etiketts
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
        ? 'Nächstes Spiel'
        : 'Wer kommt mit?'

  // Kopf: Marke links, Punkte rechts
  pill(ctx, 'Sportwithme', P, P, story ? 38 : 32, '#FFFFFF', tk('ink'))
  const points = info.myScore?.total ?? 0
  if (points > 0) pill(ctx, `+${points}`, W - P, P, story ? 48 : 40, tk('accent'), '#FFFFFF', 'right')

  // Band unten: für alle, die das Bild sehen
  const bandH = story ? 250 : 168
  ctx.fillStyle = tk('ink')
  ctx.fillRect(0, H - bandH, W, H - bandH)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  font(ctx, 700, story ? 46 : 38)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(wrap(ctx, 'Sieh, wann deine Freunde spielen.', W - 2 * P, 1)[0], P, H - bandH + (story ? 104 : 72))
  font(ctx, 600, story ? 38 : 32)
  ctx.fillStyle = tk('fan')
  ctx.fillText(wrap(ctx, link, W - 2 * P, 1)[0], P, H - bandH + (story ? 170 : 122))

  // Karte: zuerst messen, dann von oben nach unten zeichnen
  const cx = P
  const cw = W - 2 * P
  const pad = story ? 48 : 40
  const inner = cw - 2 * pad
  const teamSize = story ? 72 : 58
  const scoreWidth = result ? 130 : 0
  const crestSize = story ? 64 : 52
  const crests = await Promise.all([info.home, info.away].map((t) => (t.crestUrl ? loadImage(t.crestUrl).catch(() => null) : Promise.resolve(null))))
  const hasCrest = crests.some(Boolean)
  const nameWidth = inner - scoreWidth - (hasCrest ? crestSize + 20 : 0)
  const teams = ([
    [info.home, result?.home, result?.away, crests[0]],
    [info.away, result?.away, result?.home, crests[1]],
  ] as const).map(([team, score, other, crest]) => {
    let size = teamSize
    let lines: string[] = []
    for (; size >= teamSize - 24; size -= 6) {
      font(ctx, 700, size, true)
      lines = wrap(ctx, team.name, nameWidth, 1)
      if (!lines[0].endsWith('…')) break
    }
    if (lines[0].endsWith('…')) {
      size = teamSize - 14
      font(ctx, 700, size, true)
      lines = wrap(ctx, team.name, nameWidth, 2)
    }
    return { score, other, crest, size, lines }
  })
  const stats = over && info.myReport && story ? REPORT_STATS[info.sport] : null
  const when = `${formatDateLong(info.start)}, ${formatTime(info.start)}`
  const where = placeLabel(info.venue)
  const what = [SPORT_LABEL[info.sport], leagueName(info.league)].filter(Boolean).join(', ')
  const metaSize = story ? 36 : 30
  const kickerH = (story ? 34 : 30) * 1.7
  const teamsH = teams.reduce((h, t) => h + t.lines.length * t.size * 1.06, 0) + 16
  const statsH = stats ? 150 : 0
  const metaH = metaSize * 1.45 * 3
  const cardH = pad + kickerH + 32 + teamsH + 28 + 2 + 32 + statsH + metaH + pad - 12
  const cy = H - bandH - (story ? 56 : 40) - cardH

  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.roundRect(cx, cy, cw, cardH, story ? 44 : 36)
  ctx.fill()

  let y = cy + pad
  pill(ctx, kicker, cx + pad, y, story ? 34 : 30, tone === 'ink' ? tk('ink') : color, '#FFFFFF')
  y += kickerH + 32

  ctx.textBaseline = 'top'
  for (const { score, other, crest, size, lines } of teams) {
    const lost = score !== undefined && other !== undefined && score < other
    ctx.fillStyle = lost ? tk('ink-2') : tk('ink')
    let x = cx + pad
    if (hasCrest) {
      if (crest) {
        const k = Math.min(crestSize / crest.width, crestSize / crest.height)
        ctx.drawImage(crest, x + (crestSize - crest.width * k) / 2, y + (size - crest.height * k) / 2, crest.width * k, crest.height * k)
      }
      x += crestSize + 20
    }
    font(ctx, 700, size, true)
    ctx.textAlign = 'left'
    lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * 1.06))
    if (score !== undefined) {
      ctx.textAlign = 'right'
      font(ctx, 700, teamSize, true)
      ctx.fillText(String(score), cx + cw - pad, y)
      ctx.textAlign = 'left'
    }
    y += lines.length * size * 1.06
  }
  y += 16 + 28
  ctx.fillStyle = tk('line')
  ctx.fillRect(cx + pad, y, inner, 2)
  y += 2 + 32

  if (stats) {
    stats.forEach((def, i) => {
      const x = cx + pad + (i * inner) / stats.length
      font(ctx, 400, 30)
      ctx.fillStyle = tk('ink-2')
      ctx.fillText(def.label, x, y)
      font(ctx, 700, 72, true)
      ctx.fillStyle = tk('ink')
      ctx.fillText(String(info.myReport!.stats[def.key] ?? 0), x, y + 40)
    })
    y += statsH
  }

  ;[when, where, what].forEach((text, i) => {
    font(ctx, i === 0 ? 700 : 400, metaSize)
    ctx.fillStyle = i === 0 ? tk('ink') : tk('ink-2')
    ctx.fillText(wrap(ctx, text, inner, 1)[0], cx + pad, y + i * metaSize * 1.45)
  })
  ctx.textBaseline = 'alphabetic'
}

export function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Bild konnte nicht erzeugt werden'))), 'image/png'))
}
