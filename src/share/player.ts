import { formatDateLong } from '../domain/dates'
import { color as tk } from '../design/palette'
import { outcome, REPORT_STATS } from '../domain/reports'
import type { MatchInfo } from '../domain/world'
import { inkOn, ownScore } from '../screens/Celebration'
import { font, wrap, type CardFormat } from './card'

const SIZE: Record<CardFormat, [number, number]> = { story: [1080, 1920], square: [1080, 1080] }

export interface PlayerCardOptions {
  info: MatchInfo
  format: CardFormat
  teamId: string
  name: string
  avatar: string
  /** Spiele am Stück gepostet */
  streak: number
  link: string
  photo?: string
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Bild nicht geladen'))
    img.src = src
  })
}

function rgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

/** «2 Tore, 1 Assist»; Nullwerte fallen weg */
export function statLine(info: MatchInfo, stats: Record<string, number>): string {
  return REPORT_STATS[info.sport]
    .filter((def) => (stats[def.key] ?? 0) > 0)
    .map((def) => `${stats[def.key]} ${stats[def.key] === 1 ? def.one : def.label}`)
    .join(', ')
}

/**
 * Teilen-Bild für das eigene Resultat: Teamfarbe als Grund, das Resultat
 * sehr gross, darunter die eigenen Werte, Name und Avatar, die Serie klein.
 */
export async function drawPlayerCard(canvas: HTMLCanvasElement, o: PlayerCardOptions) {
  const { info, format, teamId } = o
  const [W, H] = SIZE[format]
  canvas.width = W
  canvas.height = H
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px "Archivo Variable"`))).catch(() => undefined)
  const ctx = canvas.getContext('2d')!
  const story = format === 'story'
  const P = 72
  const inner = W - 2 * P
  const team = info.home.id === teamId ? info.home : info.away
  const other = info.home.id === teamId ? info.away : info.home
  const bg = team.color ?? tk('ink')
  const fg = inkOn(bg)
  const soft = fg === '#ffffff' ? 'rgba(255,255,255,0.78)' : 'rgba(0,0,0,0.72)'

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // Eigenes Foto oben, läuft in die Teamfarbe aus
  const photo = o.photo ? await loadImage(o.photo).catch(() => null) : null
  if (photo && story) {
    const h = H * 0.42
    const scale = Math.max(W / photo.width, h / photo.height)
    ctx.drawImage(photo, (W - photo.width * scale) / 2, (h - photo.height * scale) / 2, photo.width * scale, photo.height * scale)
    const fade = ctx.createLinearGradient(0, h * 0.45, 0, h)
    fade.addColorStop(0, rgba(bg.length === 7 ? bg : '#000000', 0))
    fade.addColorStop(1, rgba(bg.length === 7 ? bg : '#000000', 1))
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, W, h + 2)
  }

  // Kopf: Avatar und Name links, Marke rechts
  const avatarSize = story ? 112 : 88
  const avatar = await loadImage(o.avatar).catch(() => null)
  ctx.save()
  ctx.fillStyle = '#F1F2F4'
  ctx.beginPath()
  ctx.arc(P + avatarSize / 2, P + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.clip()
  if (avatar) ctx.drawImage(avatar, P, P, avatarSize, avatarSize)
  ctx.restore()
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = fg
  font(ctx, 700, story ? 44 : 38)
  ctx.fillText(wrap(ctx, o.name, inner - avatarSize - 300, 1)[0], P + avatarSize + 24, P + avatarSize / 2 - 20)
  font(ctx, 400, story ? 32 : 28)
  ctx.fillStyle = soft
  ctx.fillText(wrap(ctx, team.name, inner - avatarSize - 300, 1)[0], P + avatarSize + 24, P + avatarSize / 2 + 26)
  ctx.textAlign = 'right'
  font(ctx, 700, 34)
  ctx.fillStyle = fg
  ctx.fillText('Sportwithme', W - P, P + avatarSize / 2)

  // Resultat gross, aus eigener Sicht
  const ended = outcome(info, teamId)
  const word = ended ? { win: 'Sieg', loss: 'Niederlage', draw: 'Unentschieden' }[ended] : 'Spiel'
  const score = ownScore(info, teamId) ?? '–'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  let y = story ? H * 0.58 : H * 0.54
  font(ctx, 600, story ? 44 : 38)
  ctx.fillStyle = fg
  const head = wrap(ctx, `${word} gegen ${other.name}`, inner, 2)
  const headTop = y - (story ? 330 : 270) - (head.length - 1) * 54
  head.forEach((line, i) => ctx.fillText(line, P, headTop + i * 54))
  let size = story ? 340 : 280
  font(ctx, 700, size, true)
  while (ctx.measureText(score).width > inner && size > 120) font(ctx, 700, (size -= 20), true)
  ctx.fillText(score, P - size * 0.04, y)

  // Eigene Werte
  const stats = info.myReport?.stats ?? {}
  const line = statLine(info, stats)
  y += story ? 130 : 100
  if (line) {
    font(ctx, 700, story ? 72 : 60, true)
    for (const l of wrap(ctx, line, inner, 2)) {
      ctx.fillText(l, P, y)
      y += story ? 80 : 66
    }
  }
  if (o.streak >= 2) {
    font(ctx, 400, story ? 36 : 32)
    ctx.fillStyle = soft
    ctx.fillText(`${o.streak} Spiele am Stück gepostet`, P, y + 10)
  }

  // Fuss: wann, wo, Link
  ctx.fillStyle = soft
  font(ctx, 400, 32)
  ctx.fillText(wrap(ctx, `${formatDateLong(info.start)}, ${info.venue.name}`, inner, 1)[0], P, H - P - 56)
  ctx.fillStyle = fg
  font(ctx, 600, 36)
  ctx.fillText(wrap(ctx, o.link, inner, 1)[0], P, H - P)
}
