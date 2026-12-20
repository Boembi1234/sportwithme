import { font, wrap, type CardFormat } from './card'
import type { Recap } from '../domain/recap'
import { color as tk } from '../design/palette'

const SIZE: Record<CardFormat, [number, number]> = { story: [1080, 1920], square: [1080, 1080] }

/** Saison-Rückblick als Bild: grosse Zahlen auf Schwarz, ein roter Stempel */
export async function drawRecap(canvas: HTMLCanvasElement, r: Recap, name: string, format: CardFormat, link: string) {
  const [W, H] = SIZE[format]
  canvas.width = W
  canvas.height = H
  await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 40px "Archivo Variable"`))).catch(() => undefined)
  const ctx = canvas.getContext('2d')!
  const story = format === 'story'
  const P = 72
  const inner = W - 2 * P

  ctx.fillStyle = tk('ink')
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'

  let y = story ? 200 : 130
  font(ctx, 600, 36)
  ctx.fillStyle = tk('accent')
  ctx.fillText(`Saison ${r.label}`, P, y)
  y += story ? 100 : 80
  font(ctx, 700, story ? 96 : 76, true)
  ctx.fillStyle = tk('paper')
  for (const line of wrap(ctx, name, inner, 2)) {
    ctx.fillText(line, P, y)
    y += story ? 100 : 80
  }

  // Zahlen im Raster: 2 × 2
  const cells: [string, string][] = [
    [String(r.games), r.games === 1 ? 'Spiel' : 'Spiele'],
    [String(r.mainValue), r.mainLabel],
    [String(r.venues), r.venues === 1 ? 'Halle' : 'Hallen'],
    [String(r.longestStreak), 'Spiele am Stück'],
  ]
  y += story ? 80 : 30
  const cellH = story ? 300 : 210
  const numSize = story ? 200 : 140
  cells.forEach(([num, label], i) => {
    const x = P + (i % 2) * (inner / 2)
    const top = y + Math.floor(i / 2) * cellH
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x + inner / 2 - 24, top)
    ctx.stroke()
    font(ctx, 700, numSize, true)
    ctx.fillStyle = i === 1 ? tk('accent') : tk('paper')
    ctx.fillText(num, x, top + numSize * 0.95)
    font(ctx, 400, 34)
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.fillText(label, x, top + numSize * 0.95 + 50)
  })
  y += cellH * 2 + (story ? 40 : 0)

  // Bestes Spiel
  if (r.best && story) {
    font(ctx, 600, 32)
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.fillText('Bestes Spiel', P, y)
    y += 64
    font(ctx, 700, 56, true)
    ctx.fillStyle = tk('paper')
    ctx.fillText(wrap(ctx, `gegen ${r.best.opponent.name}`, inner, 1)[0], P, y)
    if (r.bestLine) {
      y += 56
      font(ctx, 400, 36)
      ctx.fillStyle = 'rgba(255,255,255,0.75)'
      ctx.fillText(wrap(ctx, r.bestLine, inner, 1)[0], P, y)
    }
  }

  // Fuss: Marke und Link
  font(ctx, 700, 40)
  ctx.fillStyle = tk('paper')
  ctx.fillText('Sportwithme', P, H - P)
  font(ctx, 400, 30)
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.fillText(link, W - P, H - P)
  ctx.textAlign = 'left'
}
