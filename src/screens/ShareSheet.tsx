import { useEffect, useRef, useState } from 'react'
import { now } from '../domain/clock'
import { isOver } from '../domain/reports'
import type { MatchInfo } from '../domain/world'
import { drawCard, toBlob, type CardFormat } from '../share/card'
import { drawPlayerCard } from '../share/player'
import { playerStreak } from '../domain/player'
import { readSkipped } from '../domain/skipped'
import { avatarArt } from '../ui/avatarArt'
import { useAppData } from '../state/AppData'
import { matchUrl, useUi } from '../state/Ui'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Sheet } from '../ui/Sheet'

function Body({ info }: { info: MatchInfo }) {
  const { closeShare, openPlan } = useUi()
  const { world } = useAppData()
  // Eigenes Foto vom Spiel, aus dem Bericht oder dem Check-in
  const photo =
    info.myReport?.photo ?? world.standings.get(world.me.id)?.checkIns.find((c) => c.checkIn.matchId === info.match.id)?.checkIn.photo
  const canvas = useRef<HTMLCanvasElement>(null)
  const [format, setFormat] = useState<CardFormat>('story')
  const [message, setMessage] = useState('')
  const over = isOver(info, now())
  // Uhr-Parameter und Tab gehören nicht in einen geteilten Link
  const path = matchUrl(info.match.id).split(/[?#]/)[0]
  const url = `${window.location.origin}${path}`

  // Eigenes Resultat: Spielerbild mit Teamfarbe statt Karte
  const ownTeamId = over && info.myReport ? (world.me.teamIds.includes(info.away.id) && !world.me.teamIds.includes(info.home.id) ? info.away.id : world.me.teamIds.includes(info.home.id) ? info.home.id : null) : null
  const me = world.me
  const streak = ownTeamId ? playerStreak(world, me.id, now(), readSkipped()) : 0

  useEffect(() => {
    if (!canvas.current) return
    const link = `${window.location.host}${path}`
    if (ownTeamId)
      void drawPlayerCard(canvas.current, { info, format, teamId: ownTeamId, name: me.name, avatar: me.avatarUrl || avatarArt(me.id || me.name), streak, link, photo })
    // Auf dem Bild nur die Adresse: kurz, lesbar, zum Abtippen
    else void drawCard(canvas.current, { info, format, over, photo, link: window.location.host })
  }, [info, format, over, path, photo, ownTeamId, me, streak])

  async function shareImage() {
    const blob = await toBlob(canvas.current!)
    const file = new File([blob], `sportwithme-${info.match.id}.png`, { type: 'image/png' })
    const text = `${info.home.name} gegen ${info.away.name}`
    // Instagram übernimmt keinen Text: Link vorab kopieren, für den Link-Sticker
    void navigator.clipboard?.writeText(url).then(
      () => setMessage('Link zum Spiel kopiert. In der Instagram-Story als Link-Sticker einfügen.'),
      () => undefined,
    )
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${text}\n${url}` })
        return
      }
    } catch (error) {
      // Abbrechen im Teilen-Menü ist kein Fehler
      if ((error as DOMException).name === 'AbortError') return
    }
    // Ohne Teilen-Menü (Desktop): Bild speichern und Link kopieren
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = file.name
    link.click()
    URL.revokeObjectURL(link.href)
    const copied = await navigator.clipboard?.writeText(url).then(
      () => true,
      () => false,
    )
    setMessage(copied ? 'Bild gespeichert, Link kopiert.' : 'Bild gespeichert.')
  }

  return (
    <div className="px-4 pb-8">
      <h2 className="t-display">Spiel teilen</h2>
      <p className="t-meta mt-1 text-ink-2">
        {info.home.name} gegen {info.away.name}
      </p>

      <div className="mt-6 flex items-center justify-between">
        <h3 className="t-title">Als Bild</h3>
        <div className="flex gap-2">
          <Chip active={format === 'story'} onToggle={() => setFormat('story')}>
            Hochkant
          </Chip>
          <Chip active={format === 'square'} onToggle={() => setFormat('square')}>
            Quadrat
          </Chip>
        </div>
      </div>
      <div className="mt-3 flex justify-center bg-surface py-4">
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Grafik zum Teilen: ${info.home.name} gegen ${info.away.name}`}
          className={['bg-paper shadow-float', format === 'story' ? 'h-80 w-45' : 'size-64'].join(' ')}
        />
      </div>
      <Button variant="primary" className="mt-4" onClick={shareImage}>
        Bild teilen
      </Button>
      <p className="t-meta mt-2 text-ink-2" role="status">
        {message || 'Öffnet das Teilen-Menü mit WhatsApp, Instagram und weiteren Apps. Der Link zum Spiel wird dabei kopiert, für Instagram als Link-Sticker.'}
      </p>

      {!over && (
        <>
          <h3 className="t-title mt-8">Mit Freunden in der App</h3>
          <p className="t-meta mt-1 text-ink-2">{info.ownMatch ? 'Lade Freunde zum Zuschauen ein. Wer zusagt, siehst du im Spiel.' : 'Lade Freunde ein und leg einen Treffpunkt fest. Alle Eingeladenen sehen, wer kommt.'}</p>
          <Button
            className="mt-3"
            onClick={() => {
              closeShare()
              openPlan(info.match.id)
            }}
          >
            Einladen
          </Button>
        </>
      )}
    </div>
  )
}

/** Ein Spiel teilen: als Grafik nach aussen, als Einladung an Freunde in der App */
export function ShareSheet() {
  const { world } = useAppData()
  const { shareMatchId, closeShare } = useUi()
  const current = shareMatchId ? (world.matchById.get(shareMatchId) ?? null) : null
  const [last, setLast] = useState<MatchInfo | null>(current)
  if (current && current !== last) setLast(current)
  const info = current ?? last
  if (!info) return null
  return (
    <Sheet open={current !== null} onClose={closeShare} label={`${info.home.name} gegen ${info.away.name} teilen`}>
      <Body key={info.match.id} info={info} />
    </Sheet>
  )
}
