import QRCode from 'qrcode'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useAppData } from '../state/AppData'
import { Avatar } from './Avatar'
import { Button } from './Button'
import { Chip } from './Chip'

const QrScanner = lazy(() => import('./QrScanner').then((m) => ({ default: m.QrScanner })))

type Mode = 'zeigen' | 'scannen'
type Scan = { state: 'läuft' } | { state: 'verbunden'; friendId: string } | { state: 'angefragt' } | { state: 'fehler'; text: string }

const OWN_CODE = 'Das ist dein eigener Code. Scanne den Code auf dem Handy deines Freundes.'

/**
 * Treffen vor Ort: den eigenen Code zeigen oder den Code des anderen gleich
 * hier mit der Kamera scannen. Danach seid ihr verbunden.
 */
export function FriendQr({ url }: { url: string }) {
  const { world, connectByLink } = useAppData()
  const [mode, setMode] = useState<Mode>('zeigen')
  const [scan, setScan] = useState<Scan>({ state: 'läuft' })
  const [image, setImage] = useState('')
  const card = useRef<HTMLDivElement>(null)
  // Aufgeklappt unter dem Knopf: ganz ins Bild holen
  useEffect(() => {
    card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [mode, scan.state])
  useEffect(() => {
    let live = true
    void QRCode.toDataURL(url, { margin: 1, width: 560, errorCorrectionLevel: 'M', color: { dark: '#0c3b2e', light: '#ffffff' } }).then(
      (data) => live && setImage(data),
    )
    return () => {
      live = false
    }
  }, [url])

  async function read(text: string) {
    if (text === url) return setScan({ state: 'fehler', text: OWN_CODE })
    try {
      const { friendId, status } = await connectByLink(text)
      if (friendId === world.me.id) return setScan({ state: 'fehler', text: OWN_CODE })
      setScan(status === 'accepted' ? { state: 'verbunden', friendId } : { state: 'angefragt' })
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      setScan({
        state: 'fehler',
        text: /^kein/.test(message)
          ? 'Das ist kein Sportwithme-Code. Lass deinen Freund in der App unter Freunde seinen QR-Code öffnen.'
          : message === 'nur mit Konto'
            ? 'Verbinden geht erst mit einem Konto.'
            : /ungültig/.test(message)
              ? 'Dieser Code gilt nicht mehr. Dein Freund findet den aktuellen in der App unter Freunde.'
              : 'Das hat nicht geklappt. Prüfe die Verbindung und versuch es nochmals.',
      })
    }
  }

  function switchTo(next: Mode) {
    setMode(next)
    setScan({ state: 'läuft' })
  }

  const friend = scan.state === 'verbunden' ? world.friends.find((u) => u.id === scan.friendId) : undefined

  return (
    <div ref={card} className="card mt-4 scroll-mb-28 flex flex-col items-center p-5 text-center">
      <div role="tablist" aria-label="QR-Code" className="flex gap-2">
        <Chip active={mode === 'zeigen'} onToggle={() => switchTo('zeigen')}>
          Mein Code
        </Chip>
        <Chip active={mode === 'scannen'} onToggle={() => switchTo('scannen')}>
          Code scannen
        </Chip>
      </div>

      {mode === 'zeigen' ? (
        <>
          <div className="mt-5 flex items-center gap-2">
            <Avatar user={world.me} link={false} />
            <span className="t-body-strong">{world.me.name}</span>
          </div>
          <div className="mt-4 aspect-square w-full max-w-64">
            {image && <img src={image} alt={`QR-Code: Einladung von ${world.me.name}`} className="size-full" draggable={false} />}
          </div>
          <p className="t-body mt-4">Dein Freund scannt den Code hier in Sportwithme unter «Code scannen» oder mit der Kamera seines Handys.</p>
          <p className="t-meta mt-1 text-ink-2">Danach seid ihr verbunden. Hat er noch kein Konto, legt er zuerst eins an.</p>
        </>
      ) : scan.state === 'verbunden' ? (
        <>
          <div className="mt-6">{friend && <Avatar user={friend} size={64} link={false} />}</div>
          <p className="t-title mt-3">{friend ? `Du und ${friend.name.split(' ')[0]} seid verbunden` : 'Ihr seid verbunden'}</p>
          <p className="t-body mt-1 text-ink-2">Ihr seht jetzt gegenseitig, wann und wo ihr spielt.</p>
          <Button className="mt-5" onClick={() => setScan({ state: 'läuft' })}>
            Nächsten Code scannen
          </Button>
        </>
      ) : scan.state === 'angefragt' ? (
        <>
          <p className="t-title mt-6">Anfrage geschickt</p>
          <p className="t-body mt-1 text-ink-2">Sobald dein Freund sie annimmt, seid ihr verbunden.</p>
          <Button className="mt-5" onClick={() => setScan({ state: 'läuft' })}>
            Nächsten Code scannen
          </Button>
        </>
      ) : scan.state === 'fehler' ? (
        <>
          <p className="t-body mt-6">{scan.text}</p>
          <Button className="mt-5" onClick={() => setScan({ state: 'läuft' })}>
            Nochmals scannen
          </Button>
        </>
      ) : (
        <>
          <div className="mt-5 flex w-full justify-center">
            <Suspense fallback={<div className="aspect-square w-full max-w-64 rounded-md bg-surface" />}>
              <QrScanner onResult={read} />
            </Suspense>
          </div>
          <p className="t-body mt-4">Halte die Kamera auf den QR-Code deines Freundes.</p>
        </>
      )}
    </div>
  )
}
