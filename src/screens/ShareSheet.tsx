import { Check } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { now } from '../domain/clock'
import { isOver } from '../domain/reports'
import type { MatchInfo } from '../domain/world'
import { drawCard, toBlob, type CardFormat } from '../share/card'
import { useAppData } from '../state/AppData'
import { matchUrl, useUi } from '../state/Ui'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Sheet } from '../ui/Sheet'

const STATUS_TEXT = { open: 'eingeladen', going: 'geht hin', declined: 'kann nicht' }

function Body({ info }: { info: MatchInfo }) {
  const { world, invite } = useAppData()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [format, setFormat] = useState<CardFormat>('story')
  const [message, setMessage] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const over = isOver(info, now())
  // Uhr-Parameter und Tab gehören nicht in einen geteilten Link
  const path = matchUrl(info.match.id).split(/[?#]/)[0]
  const url = `${window.location.origin}${path}`

  useEffect(() => {
    if (canvas.current) void drawCard(canvas.current, { info, format, over, link: `${window.location.host}${path}` })
  }, [info, format, over, path])

  async function shareImage() {
    const blob = await toBlob(canvas.current!)
    const file = new File([blob], `sportwithme-${info.match.id}.png`, { type: 'image/png' })
    const text = `${info.home.name} gegen ${info.away.name}`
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

  const statusOf = new Map<string, keyof typeof STATUS_TEXT>(info.friendsGoing.map((u) => [u.id, 'going']))
  for (const i of info.invited) statusOf.set(i.user.id, i.status)
  // Wer selbst spielt, braucht keine Einladung
  const friends = world.friends.filter((u) => !info.friendsPlaying.some((p) => p.id === u.id))
  const open = friends.filter((u) => !statusOf.has(u.id))
  const allPicked = open.length > 0 && open.every((u) => picked.has(u.id))

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function send() {
    await invite(info.match.id, [...picked])
    setPicked(new Set())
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
        {message || 'Öffnet das Teilen-Menü mit WhatsApp, Instagram und weiteren Apps. Der Link zum Spiel geht mit.'}
      </p>

      {!over && (
        <>
          <div className="mt-8 flex items-baseline justify-between">
            <h3 className="t-title">Freunde einladen</h3>
            {open.length > 0 && (
              <button
                type="button"
                className="t-meta-strong -my-3 h-11"
                onClick={() => setPicked(allPicked ? new Set() : new Set(open.map((u) => u.id)))}
              >
                {allPicked ? 'Auswahl aufheben' : 'Alle auswählen'}
              </button>
            )}
          </div>
          <ul className="mt-1">
            {friends.map((user) => {
              const status = statusOf.get(user.id)
              const on = picked.has(user.id)
              return (
                <li key={user.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={status ? true : on}
                    disabled={Boolean(status)}
                    onClick={() => toggle(user.id)}
                    className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
                  >
                    <Avatar user={user} />
                    <span className="min-w-0 flex-1">
                      <span className="t-body-strong block truncate">{user.name}</span>
                      {status && <span className="t-meta block text-ink-2">{STATUS_TEXT[status]}</span>}
                    </span>
                    {!status && (
                      <span
                        aria-hidden
                        className={['grid size-6 place-items-center rounded-full', on ? 'bg-ink text-paper' : 'inset-ring-2 inset-ring-ink-3'].join(' ')}
                      >
                        {on && <Check size={16} weight="bold" />}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
          <Button variant="secondary" className="mt-3" disabled={picked.size === 0} onClick={send}>
            {picked.size > 1 ? `${picked.size} Einladungen senden` : 'Einladung senden'}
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
