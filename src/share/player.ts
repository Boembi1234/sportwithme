import { formatDateLong } from '../domain/dates'
import { color as tk } from '../design/palette'
import { outcome, REPORT_STATS } from '../domain/reports'
import type { MatchInfo } from '../domain/world'
import { ownScore } from '../screens/Celebration'
import { cover, coverTop, font, loadImage, pill, sceneUrl, wrap, type CardFormat } from './card'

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

/** «2 Tore, 1 Assist»; Nullwerte fallen weg */
export function statLine(info: MatchInfo, stats: Record<string, number>): string {
  return REPORT_STATS[info.sport]
    .filter((def) => (stats[def.key] ?? 0) > 0)
    .map((def) => `${stats[def.key]} ${stats[def.key] === 1 ? def.one : def.label}`)
    .join(', ')
}

const MOOD = { win: 'sieg', loss: 'niederlage', draw: 'remis' } as const

/**
 * Teilen-Bild für das eigene Resultat: Knet-Figur, die zum Ausgang passt
 * (jubelnd, enttäuscht, schulterzuckend), darauf eine Karte mit Resultat,
 * eigenen Werten und Name, unten das Band für alle, die es sehen.
 */
export async function drawPlayerCard(canvas: HTMLCanvasElement, o: PlayerCardOptions) {
  const { info, format, teamId } = o
  const [W, H] = SIZE[format]
  canvas.width = W
  canvas.height = H
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px "Archivo Variable"`))).catch(() => undefined)
  const ctx = canvas.getContext('2d')!
  const story = format === 'story'
  const P = story ? 64 : 56
  const other = info.home.id === teamId ? info.away : info.home
  const team = info.home.id === teamId ? info.home : info.away
  const ended = outcome(info, teamId)

  // Hintergrund: eigenes Foto, sonst Stimmung zum Ausgang, sonst Szene der Sportart
  const photo = o.photo ? await loadImage(o.photo).catch(() => null) : null
  const mood = ended ? await loadImage(`/share/resultat/${info.sport}-${MOOD[ended]}.webp`).catch(() => null) : null
  const bg = photo ?? mood ?? (await loadImage(sceneUrl(info.sport)).catch(() => null))
  if (bg) (photo ? cover : coverTop)(ctx, bg, W, H)
  else {
    ctx.fillStyle = tk('surface')
    ctx.fillRect(0, 0, W, H)
  }

  pill(ctx, 'Sportwithme', P, P, story ? 38 : 32, '#FFFFFF', tk('ink'))

  // Band unten
  const bandH = story ? 250 : 168
  ctx.fillStyle = tk('ink')
  ctx.fillRect(0, H - bandH, W, bandH)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  font(ctx, 700, story ? 46 : 38)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(wrap(ctx, 'Sieh, wann deine Freunde spielen.', W - 2 * P, 1)[0], P, H - bandH + (story ? 104 : 72))
  font(ctx, 600, story ? 38 : 32)
  ctx.fillStyle = tk('fan')
  ctx.fillText(wrap(ctx, o.link, W - 2 * P, 1)[0], P, H - bandH + (story ? 170 : 122))

  // Karte messen
  const cx = P
  const cw = W - 2 * P
  const pad = story ? 48 : 36
  const inner = cw - 2 * pad
  const avatarSize = story ? 88 : 64
  const word = ended ? { win: 'Sieg', loss: 'Niederlage', draw: 'Unentschieden' }[ended] : 'Spiel'
  const tone = ended === 'win' ? tk('win') : ended === 'loss' ? tk('loss') : tk('fan')
  const score = ownScore(info, teamId) ?? '–'
  const scoreSize = story ? 180 : 120
  const line = statLine(info, info.myReport?.stats ?? {})
  const statSize = story ? 52 : 40
  font(ctx, 700, statSize, true)
  const statLines = line ? wrap(ctx, line, inner, 2) : []
  const kickerH = (story ? 34 : 28) * 1.7
  const metaSize = story ? 34 : 28
  const streak = o.streak >= 2 && story
  const cardH =
    pad + avatarSize + 32 + kickerH + 20 + scoreSize * 0.95 + 24 + statLines.length * statSize * 1.1 + (streak ? 50 : 0) + 28 + 2 + 28 + metaSize * 1.2 + pad
  const cy = H - bandH - (story ? 56 : 32) - cardH

  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.roundRect(cx, cy, cw, cardH, story ? 44 : 36)
  ctx.fill()

  // Kopf der Karte: Avatar, Name, Team
  let y = cy + pad
  const avatar = await loadImage(o.avatar).catch(() => null)
  ctx.save()
  ctx.fillStyle = tk('surface')
  ctx.beginPath()
  ctx.arc(cx + pad + avatarSize / 2, y + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.clip()
  if (avatar) ctx.drawImage(avatar, cx + pad, y, avatarSize, avatarSize)
  ctx.restore()
  ctx.textBaseline = 'middle'
  ctx.fillStyle = tk('ink')
  font(ctx, 700, story ? 40 : 32)
  ctx.fillText(wrap(ctx, o.name, inner - avatarSize - 24, 1)[0], cx + pad + avatarSize + 24, y + avatarSize / 2 - (story ? 20 : 16))
  font(ctx, 400, story ? 30 : 24)
  ctx.fillStyle = tk('ink-2')
  ctx.fillText(wrap(ctx, team.name, inner - avatarSize - 24, 1)[0], cx + pad + avatarSize + 24, y + avatarSize / 2 + (story ? 22 : 18))
  y += avatarSize + 32

  // Ausgang und Gegner
  pill(ctx, word, cx + pad, y, story ? 34 : 28, tone, '#FFFFFF')
  font(ctx, 700, story ? 34 : 28)
  const pillW = ctx.measureText(word).width + 2 * (story ? 34 : 28) * 0.6
  font(ctx, 400, story ? 32 : 26)
  ctx.fillStyle = tk('ink-2')
  ctx.textBaseline = 'middle'
  ctx.fillText(wrap(ctx, `gegen ${other.name}`, inner - pillW - 20, 1)[0], cx + pad + pillW + 20, y + kickerH / 2)
  y += kickerH + 20

  // Resultat gross
  ctx.textBaseline = 'top'
  ctx.fillStyle = tk('ink')
  let size = scoreSize
  font(ctx, 700, size, true)
  while (ctx.measureText(score).width > inner && size > 80) font(ctx, 700, (size -= 10), true)
  ctx.fillText(score, cx + pad - size * 0.03, y - size * 0.08)
  y += scoreSize * 0.95 + 24

  // Eigene Werte und Serie
  font(ctx, 700, statSize, true)
  for (const l of statLines) {
    ctx.fillText(l, cx + pad, y)
    y += statSize * 1.1
  }
  if (streak) {
    font(ctx, 400, 32)
    ctx.fillStyle = tk('ink-2')
    ctx.fillText(`${o.streak} Spiele am Stück gepostet`, cx + pad, y + 6)
    y += 50
  }
  y += 28
  ctx.fillStyle = tk('line')
  ctx.fillRect(cx + pad, y, inner, 2)
  y += 2 + 28

  font(ctx, 400, metaSize)
  ctx.fillStyle = tk('ink-2')
  ctx.fillText(wrap(ctx, `${formatDateLong(info.start)}, ${info.venue.name}`, inner, 1)[0], cx + pad, y)
  ctx.textBaseline = 'alphabetic'
}
